import { Prisma } from "@prisma/client";
import type { Role } from "@prisma/client";
import { hashPassword } from "../../lib/argon2.js";
import { Errors } from "../../lib/app-error.js";
import { prisma } from "../../lib/prisma.js";
import { recordAudit } from "../audit-logs/audit-logs.service.js";
import { PUBLIC_USER_SELECT } from "../../lib/user-select.js";
import type {
  CreateUserDto,
  ListUsersQueryDto,
  SetPasswordDto,
  UpdateUserDto,
  UpdateUserStatusDto,
} from "./dto/index.js";
import type { ListUsersResult, UserView } from "./users.types.js";

export interface UserActor {
  id: string;
  role: Role;
}

const isSuperAdmin = (actor: UserActor): boolean =>
  actor.role === "SUPER_ADMIN";

type AddressPartsInput = {
  street: string;
  purok: string;
  barangay: { name: string };
  city: { name: string };
  province: { name: string };
  region: { name: string };
};

function hasAddress(parts: AddressPartsInput | null | undefined): boolean {
  if (!parts) return false;

  return [
    parts.street,
    parts.purok,
    parts.barangay.name,
    parts.city.name,
    parts.region.name,
  ].some((part) => part.trim().length > 0);
}

function buildAddress(parts: AddressPartsInput | null | undefined): string {
  if (!parts) return "";

  return [
    parts.street,
    parts.purok,
    parts.barangay.name,
    parts.city.name,
    parts.province.name,
    parts.region.name,
  ]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ");
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
  );
}

function assertCanManage(actor: UserActor, target: UserView): void {
  if (target.role === "SUPER_ADMIN" && !isSuperAdmin(actor)) {
    throw Errors.forbidden(
      "Only super admins can manage super admin accounts",
    );
  }
}

function assertNotSelf(actorId: string, targetId: string): void {
  if (actorId === targetId) {
    throw Errors.forbidden("You cannot perform this action on your own account");
  }
}

async function mustGetUser(id: string): Promise<UserView> {
  const user = await prisma.user.findUnique({
    where: { id },
    select: PUBLIC_USER_SELECT,
  });

  if (!user) {
    throw Errors.notFound("User not found");
  }

  return user;
}

export async function listUsers(query: ListUsersQueryDto): Promise<ListUsersResult> {
  const where: Prisma.UserWhereInput = {};

  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: "insensitive" } },
      { email: { contains: query.search, mode: "insensitive" } },
    ];
  }
  where.role = query.role ?? { in: ["SUPER_ADMIN", "ADMIN"] };
  if (query.status) where.status = query.status;

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: PUBLIC_USER_SELECT,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    users,
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.ceil(total / query.pageSize),
  };
}

export async function getUserById(id: string): Promise<UserView> {
  return mustGetUser(id);
}

export async function createUser(
  actor: UserActor,
  input: CreateUserDto,
): Promise<UserView> {
  if (input.role === "SUPER_ADMIN" && !isSuperAdmin(actor)) {
    throw Errors.forbidden(
      "Only super admins can create super admin accounts",
    );
  }

  try {
    return await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash: await hashPassword(input.password),
        role: input.role,
        status: input.status,
        emailVerified: new Date(),
        contactNumber: input.contactNumber || null,
        address:
          input.addressParts && hasAddress(input.addressParts)
            ? buildAddress(input.addressParts) || null
            : null,
        addressParts:
          input.addressParts && hasAddress(input.addressParts)
            ? (input.addressParts as Prisma.InputJsonValue)
            : Prisma.JsonNull,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
      },
      select: PUBLIC_USER_SELECT,
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw Errors.conflict("That email is already in use");
    }
    throw error;
  }
}

export async function updateUser(
  actor: UserActor,
  id: string,
  input: UpdateUserDto,
): Promise<UserView> {
  const target = await mustGetUser(id);
  assertCanManage(actor, target);

  if (
    actor.id === id &&
    (input.role !== undefined || input.status !== undefined)
  ) {
    throw Errors.forbidden("You cannot change your own role or status");
  }

  if (input.role === "SUPER_ADMIN" && !isSuperAdmin(actor)) {
    throw Errors.forbidden(
      "Only super admins can assign the super admin role",
    );
  }

  const { addressParts, ...rest } = input;
  const data: Prisma.UserUpdateInput = { ...rest };

  if (addressParts !== undefined && hasAddress(addressParts)) {
    data.addressParts = addressParts as Prisma.InputJsonValue;
    data.address = buildAddress(addressParts) || null;
  }

  try {
    return await prisma.user.update({
      where: { id },
      data,
      select: PUBLIC_USER_SELECT,
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw Errors.conflict("That email is already in use");
    }
    throw error;
  }
}

const RESTRICTED_STATUSES = new Set(["PENDING", "DECLINED", "SUSPENDED", "INACTIVE"]);

export async function updateUserStatus(
  actor: UserActor,
  id: string,
  input: UpdateUserStatusDto,
): Promise<UserView> {
  const target = await mustGetUser(id);
  assertCanManage(actor, target);
  assertNotSelf(actor.id, id);

  const reason = input.reason?.trim() || null;
  if ((input.status === "DECLINED" || input.status === "SUSPENDED") && !reason) {
    throw Errors.badRequest(
      input.status === "DECLINED"
        ? "A decline reason is required"
        : "A suspension reason is required",
    );
  }

  const actorRecord = await prisma.user.findUnique({
    where: { id: actor.id },
    select: { name: true },
  });
  const actorName = actorRecord?.name ?? null;
  const now = new Date();

  const data: Prisma.UserUpdateInput = {
    status: input.status,
    statusChangedAt: now,
  };

  if (input.status === "APPROVED" || input.status === "ACTIVE") {
    data.approvedAt = target.approvedAt ?? now;
    data.approvedById = actor.id;
    data.approvedByName = actorName;
    data.declinedAt = null;
    data.declineReason = null;
    data.suspendedAt = null;
    data.suspendReason = null;
  } else if (input.status === "DECLINED") {
    data.declinedAt = now;
    data.declineReason = reason;
  } else if (input.status === "SUSPENDED") {
    data.suspendedAt = now;
    data.suspendReason = reason;
  }

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id },
      data,
      select: PUBLIC_USER_SELECT,
    });

    await tx.accountStatusHistory.create({
      data: {
        userId: id,
        previousStatus: target.status,
        status: input.status,
        reason,
        actorId: actor.id,
        actorName,
      },
    });

    if (RESTRICTED_STATUSES.has(input.status)) {
      await tx.session.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: now },
      });
    }

    if (target.role === "BRANCH" && target.branchId) {
      const branchOperationalStatus =
        input.status === "ACTIVE" || input.status === "APPROVED"
          ? "ACTIVE"
          : "INACTIVE";
      await tx.branch.update({
        where: { id: target.branchId },
        data: { status: branchOperationalStatus },
      });
    }

    const verb =
      input.status === "APPROVED" || input.status === "ACTIVE"
        ? "Approved"
        : input.status === "DECLINED"
          ? "Rejected"
          : input.status === "SUSPENDED"
            ? "Suspended"
            : "Updated";
    await recordAudit(
      {
        actorId: actor.id,
        actorName: actorName ?? "Administrator",
        actorRole: actor.role,
        action: verb === "Updated" ? "Update" : verb,
        module: target.role === "BRANCH" ? "Branches" : "Agents",
        entityType: "User",
        entityId: id,
        description: `${verb} ${target.role === "BRANCH" ? "branch" : "agent"} account ${target.name}`,
        previousValues: { status: target.status },
        newValues: { status: input.status, reason },
      },
      tx,
    );

    return user;
  });

  return updated;
}

export async function setUserPassword(
  actor: UserActor,
  id: string,
  input: SetPasswordDto,
): Promise<void> {
  const target = await mustGetUser(id);
  assertCanManage(actor, target);

  await prisma.user.update({
    where: { id },
    data: { passwordHash: await hashPassword(input.password) },
  });
}

export async function deleteUser(actor: UserActor, id: string): Promise<void> {
  const target = await mustGetUser(id);
  assertCanManage(actor, target);
  assertNotSelf(actor.id, id);

  if (target.role === "SUPER_ADMIN") {
    const superAdminCount = await prisma.user.count({
      where: { role: "SUPER_ADMIN" },
    });
    if (superAdminCount <= 1) {
      throw Errors.conflict("Cannot delete the last super admin account");
    }
  }

  await prisma.user.delete({ where: { id } });
}