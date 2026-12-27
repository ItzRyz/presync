// src/db/schema.ts
import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  serial,
  boolean,
  date,
  time,
  timestamp,
  pgEnum,
  pgSequence,
  customType,
  jsonb,
  primaryKey,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// =========================================================
// 1. DEFINISI ENUM
// =========================================================

// Enum khusus 3 Divisi Utama
export const divisionNameEnum = pgEnum('division_name', [
  'Web Development',
  'UI/UX',
  'Machine Learning',
]);

export const scanMethodEnum = pgEnum('scan_method', ['QR_CODE', 'BARCODE_128', 'MANUAL']);
export const menuOverrideEffectEnum = pgEnum('menu_override_effect', ['ALLOW', 'DENY']);
export const attendanceStatusEnum = pgEnum('attendance_status', ['PRESENT', 'LATE', 'EXCUSED']);
export const dayOfWeekEnum = pgEnum('day_of_week', [
  'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'
]);
export const cashFlowTypeEnum = pgEnum('cash_flow_type', ['IN', 'OUT']);
export const batchTypeEnum = pgEnum('batch_type', ['REGULAR', 'ICC']);


// =========================================================
// 2. MODUL DIVISI (BARU)
// =========================================================

export const divisions = pgTable('divisions', {
  id: uuid('id').defaultRandom().primaryKey(),
  // Kode singkat untuk keperluan internal/routing: 'WEB_DEV', 'UI_UX', 'ML'
  code: varchar('code', { length: 20 }).notNull().unique(),
  // Kode 2 digit untuk disisipkan ke barcode_id (contoh: '01' pada ISC2601009)
  prefixCode: varchar('prefix_code', { length: 2 }).notNull().unique(),
  // Nama resmi divisi (e.g. Web Development, UI/UX, Machine Learning, dll.)
  name: varchar('name', { length: 100 }).notNull().unique(),
  description: text('description'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const semesters = pgTable(
  'semesters',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: varchar('code', { length: 30 }).notNull().unique(),
    name: varchar('name', { length: 120 }).notNull(),
    startDate: date('start_date').notNull(),
    endDate: date('end_date').notNull(),
    isActive: boolean('is_active').default(false).notNull(),
    isArchived: boolean('is_archived').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_semesters_is_active').on(table.isActive),
    index('idx_semesters_dates').on(table.startDate, table.endDate),
  ]
);

export const batches = pgTable('batches', {
  id: uuid('id').defaultRandom().primaryKey(),
  code: varchar('code', { length: 20 }).notNull().unique(),
  name: varchar('name', { length: 100 }).notNull(),
  batchType: batchTypeEnum('batch_type').default('REGULAR').notNull(),
  startDate: date('start_date'),
  endDate: date('end_date'),
  description: text('description'),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const batchSemesters = pgTable(
  'batch_semesters',
  {
    batchId: uuid('batch_id')
      .notNull()
      .references(() => batches.id, { onDelete: 'cascade' }),
    semesterId: uuid('semester_id')
      .notNull()
      .references(() => semesters.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.batchId, table.semesterId] }),
    index('idx_batch_semesters_semester').on(table.semesterId),
  ]
);


// =========================================================
// 3. MODUL AUTENTIKASI & DYNAMIC RBAC (MULTI-ROLES)
// =========================================================

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    fullName: varchar('full_name', { length: 255 }).notNull(),
    // Kolom bawaan better-auth; tabel ini sekaligus tabel user-nya.
    emailVerified: boolean('email_verified').default(true).notNull(),
    image: text('image'),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),

    // Kode Alfanumerik tanpa simbol (Contoh: "ISC2601009") - Sangat optimal untuk Barcode Code 128B/128C & QR
    barcodeId: varchar('barcode_id', { length: 32 }).notNull().unique(),
    batch: varchar('batch', { length: 20 }).default('01').notNull(),
    batchId: uuid('batch_id').references(() => batches.id, { onDelete: 'set null' }),
    
    // Relasi ke divisi anggota
    divisionId: uuid('division_id').references(() => divisions.id, { onDelete: 'set null' }),
    
    isActive: boolean('is_active').default(true).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    // Index utama untuk lookup cepat saat proses Scan QR / Barcode 128
    uniqueIndex('idx_users_barcode_id').on(table.barcodeId),
    index('idx_users_division_id').on(table.divisionId),
    index('idx_users_batch').on(table.batch),
  ]
);

const bytea = customType<{ data: Buffer }>({ dataType: () => 'bytea' });

// Dipisah dari users supaya daftar anggota tidak ikut memuat isi foto.
export const memberPhotos = pgTable('member_photos', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  data: bytea('data').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
});

// Nomor urut anggota pada barcode_id.
export const memberBarcodeSeq = pgSequence('isc_member_barcode_seq', { startWith: 1 });

// Tabel better-auth
export const authSessions = pgTable(
  'auth_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    token: text('token').notNull().unique(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_auth_sessions_user_id').on(table.userId)]
);

export const authAccounts = pgTable(
  'auth_accounts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    password: text('password'),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_auth_accounts_provider').on(table.providerId, table.accountId),
    index('idx_auth_accounts_user_id').on(table.userId),
  ]
);

export const authVerifications = pgTable(
  'auth_verifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_auth_verifications_identifier').on(table.identifier)]
);

// Pembatas percobaan login per email
export const loginAttempts = pgTable('login_attempts', {
  email: varchar('email', { length: 255 }).primaryKey(),
  attempts: integer('attempts').notNull(),
  startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
});

export const roles = pgTable('roles', {
  id: uuid('id').defaultRandom().primaryKey(),
  code: varchar('code', { length: 50 }).notNull().unique(), // 'ADMIN', 'CLASS_MANAGER', 'TREASURER', 'MEMBER'
  name: varchar('name', { length: 100 }).notNull(),
  description: text('description'),
});

// Pivot Table Dynamic RBAC (1 User -> Multi Roles)
export const userRoles = pgTable(
  'user_roles',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    roleId: uuid('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    assignedAt: timestamp('assigned_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.roleId] }),
    index('idx_user_roles_user_id').on(table.userId),
  ]
);


// =========================================================
// 4. MODUL MANAJEMEN KELAS & SCAN ABSENSI (MVP)
// =========================================================

export const classes = pgTable(
  'classes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    // Setiap jadwal kelas rutin terikat pada 1 Divisi (Web Dev / UI/UX / ML)
    divisionId: uuid('division_id')
      .notNull()
      .references(() => divisions.id, { onDelete: 'restrict' }),
    semesterId: uuid('semester_id').references(() => semesters.id, { onDelete: 'set null' }),
    batchId: uuid('batch_id').references(() => batches.id, { onDelete: 'set null' }),
    name: varchar('name', { length: 255 }).notNull(), // Contoh: "Kelas Rutin Fundamental React"
    description: text('description'),
    dayOfWeek: dayOfWeekEnum('day_of_week').notNull(),
    startTime: time('start_time').notNull(),
    endTime: time('end_time').notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_classes_division_id').on(table.divisionId),
    index('idx_classes_semester_id').on(table.semesterId),
    index('idx_classes_batch_id').on(table.batchId),
  ]
);

export const classSessions = pgTable(
  'class_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    classId: uuid('class_id')
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    topic: varchar('topic', { length: 255 }).notNull(),
    sessionDate: date('session_date').notNull(),
    isOpen: boolean('is_open').default(true).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_class_sessions_date').on(table.sessionDate),
    index('idx_class_sessions_class_id').on(table.classId),
  ]
);

export const attendances = pgTable(
  'attendances',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => classSessions.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    scanMethod: scanMethodEnum('scan_method').notNull(),
    status: attendanceStatusEnum('status').default('PRESENT').notNull(),
    scannedBy: uuid('scanned_by').references(() => users.id, { onDelete: 'set null' }),
    scannedAt: timestamp('scanned_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_attendance_session_user').on(table.sessionId, table.userId),
    index('idx_attendances_user_id').on(table.userId),
  ]
);


// =========================================================
// 5. MODUL UANG KAS, LOG TRANSAKSI & BUKU BESAR (SEKUNDER)
// =========================================================

export const cashTransactions = pgTable(
  'cash_transactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    // Urutan pencatatan; saldo berjalan mengikuti kolom ini, bukan transaction_date.
    seq: serial('seq').notNull(),
    memberId: uuid('member_id').references(() => users.id, { onDelete: 'set null' }),
    recordedBy: uuid('recorded_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    semesterId: uuid('semester_id').references(() => semesters.id, { onDelete: 'set null' }),
    type: cashFlowTypeEnum('type').notNull(), // 'IN' atau 'OUT'
    category: varchar('category', { length: 100 }).notNull(),
    amount: integer('amount').notNull(),
    balanceBefore: integer('balance_before').notNull(),
    balanceAfter: integer('balance_after').notNull(),
    description: text('description').notNull(),
    transactionDate: timestamp('transaction_date', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_cash_tx_seq').on(table.seq),
    index('idx_cash_tx_date').on(table.transactionDate),
    index('idx_cash_tx_type').on(table.type),
    index('idx_cash_tx_member').on(table.memberId),
    index('idx_cash_tx_semester').on(table.semesterId),
  ]
);


// Tarif iuran per bulan (YYYY-MM). Bulan tanpa baris tidak ditagih.
export const duesMonths = pgTable('dues_months', {
  month: varchar('month', { length: 7 }).primaryKey(),
  amount: integer('amount').notNull(),
});


// =========================================================
// 6. DRIZZLE RELATIONS
// =========================================================

export const divisionsRelations = relations(divisions, ({ many }) => ({
  users: many(users),
  classes: many(classes),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  division: one(divisions, { fields: [users.divisionId], references: [divisions.id] }),
  userRoles: many(userRoles),
  attendances: many(attendances),
  cashPayments: many(cashTransactions, { relationName: 'member_cash_payments' }),
  recordedTransactions: many(cashTransactions, { relationName: 'cashier_recorded_tx' }),
}));

export const rolesRelations = relations(roles, ({ many }) => ({
  userRoles: many(userRoles),
}));

export const userRolesRelations = relations(userRoles, ({ one }) => ({
  user: one(users, { fields: [userRoles.userId], references: [users.id] }),
  role: one(roles, { fields: [userRoles.roleId], references: [roles.id] }),
}));

export const classesRelations = relations(classes, ({ one, many }) => ({
  division: one(divisions, { fields: [classes.divisionId], references: [divisions.id] }),
  semester: one(semesters, { fields: [classes.semesterId], references: [semesters.id] }),
  batch: one(batches, { fields: [classes.batchId], references: [batches.id] }),
  sessions: many(classSessions),
  creator: one(users, { fields: [classes.createdBy], references: [users.id] }),
}));

export const semestersRelations = relations(semesters, ({ many }) => ({
  classes: many(classes),
  cashTransactions: many(cashTransactions),
  batchSemesters: many(batchSemesters),
}));

export const batchesRelations = relations(batches, ({ many }) => ({
  classes: many(classes),
  batchSemesters: many(batchSemesters),
}));

export const batchSemestersRelations = relations(batchSemesters, ({ one }) => ({
  batch: one(batches, { fields: [batchSemesters.batchId], references: [batches.id] }),
  semester: one(semesters, { fields: [batchSemesters.semesterId], references: [semesters.id] }),
}));

export const classSessionsRelations = relations(classSessions, ({ one, many }) => ({
  class: one(classes, { fields: [classSessions.classId], references: [classes.id] }),
  attendances: many(attendances),
}));

export const attendancesRelations = relations(attendances, ({ one }) => ({
  session: one(classSessions, { fields: [attendances.sessionId], references: [classSessions.id] }),
  user: one(users, { fields: [attendances.userId], references: [users.id] }),
}));

export const cashTransactionsRelations = relations(cashTransactions, ({ one }) => ({
  member: one(users, {
    fields: [cashTransactions.memberId],
    references: [users.id],
    relationName: 'member_cash_payments',
  }),
  recorder: one(users, {
    fields: [cashTransactions.recordedBy],
    references: [users.id],
    relationName: 'cashier_recorded_tx',
  }),
  semester: one(semesters, {
    fields: [cashTransactions.semesterId],
    references: [semesters.id],
  }),
}));

// =========================================================
// 7. ADVANCED RBAC (DYNAMIC MENUS, ROLE & USER PERMISSIONS)
// =========================================================

export const appMenus = pgTable(
  'app_menus',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    key: varchar('key', { length: 100 }).notNull().unique(),
    label: varchar('label', { length: 100 }).notNull(),
    href: varchar('href', { length: 200 }).notNull(),
    groupKey: varchar('group_key', { length: 50 }).notNull().default('main'),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_app_menus_group_order').on(table.groupKey, table.sortOrder)]
);

export const roleMenuPermissions = pgTable(
  'role_menu_permissions',
  {
    roleId: uuid('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    menuId: uuid('menu_id')
      .notNull()
      .references(() => appMenus.id, { onDelete: 'cascade' }),
    canAccess: boolean('can_access').notNull().default(true),
  },
  (table) => [
    primaryKey({ columns: [table.roleId, table.menuId] }),
    index('idx_role_menu_permissions_role').on(table.roleId),
  ]
);

export const userMenuPermissions = pgTable(
  'user_menu_permissions',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    menuId: uuid('menu_id')
      .notNull()
      .references(() => appMenus.id, { onDelete: 'cascade' }),
    effect: menuOverrideEffectEnum('effect').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.menuId] }),
    index('idx_user_menu_permissions_user').on(table.userId),
  ]
);

// =========================================================
// 7. AUDIT LOG TRANSPARANSI SISTEM
// =========================================================

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    actorName: varchar('actor_name', { length: 255 }),
    actorEmail: varchar('actor_email', { length: 255 }),
    module: varchar('module', { length: 50 }).notNull(),
    action: varchar('action', { length: 50 }).notNull(),
    entityType: varchar('entity_type', { length: 80 }).notNull(),
    entityId: varchar('entity_id', { length: 120 }),
    summary: text('summary').notNull(),
    beforeData: jsonb('before_data').$type<Record<string, unknown> | null>(),
    afterData: jsonb('after_data').$type<Record<string, unknown> | null>(),
    metadata: jsonb('metadata').$type<Record<string, unknown> | null>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_audit_logs_created_at').on(table.createdAt),
    index('idx_audit_logs_module').on(table.module),
    index('idx_audit_logs_action').on(table.action),
    index('idx_audit_logs_actor_id').on(table.actorId),
  ]
);