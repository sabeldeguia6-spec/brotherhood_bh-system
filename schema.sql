CREATE DATABASE IF NOT EXISTS brotherhood_bh
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE brotherhood_bh;

CREATE TABLE users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(120) NOT NULL,
  username      VARCHAR(50)  NOT NULL UNIQUE,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('landlady','tenant') NOT NULL,
  status        ENUM('Active','Inactive') NOT NULL DEFAULT 'Active',
  tenant_id     INT NULL,
  created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE rooms (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  number      VARCHAR(20) NOT NULL UNIQUE,
  type        VARCHAR(50) NOT NULL,
  rate        DECIMAL(10,2) NOT NULL,
  status      ENUM('Active','For Inspection','Maintenance') NOT NULL DEFAULT 'Active',
  notes       TEXT,
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE tenants (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  name            VARCHAR(120) NOT NULL,
  email           VARCHAR(150) NOT NULL UNIQUE,
  phone           VARCHAR(30),
  address         TEXT,
  emergency_name  VARCHAR(120),
  emergency_phone VARCHAR(30),
  room_id         INT NULL,
  move_in         DATE,
  move_out        DATE,
  move_out_reason TEXT,
  inspection      TEXT,
  rent            DECIMAL(10,2) NOT NULL,
  status          ENUM('Active','Inactive') NOT NULL DEFAULT 'Active',
  created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE SET NULL
) ENGINE=InnoDB;

ALTER TABLE users
  ADD CONSTRAINT fk_users_tenant
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE SET NULL;

CREATE TABLE applications (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  name            VARCHAR(120) NOT NULL,
  email           VARCHAR(150) NOT NULL UNIQUE,
  phone           VARCHAR(30),
  address         TEXT,
  emergency_name  VARCHAR(120),
  emergency_phone VARCHAR(30),
  username        VARCHAR(50)  NOT NULL UNIQUE,
  password_hash   VARCHAR(255) NOT NULL,
  preference      VARCHAR(80),
  move_in         DATE,
  message         TEXT,
  status          ENUM('Pending','Approved','Rejected') NOT NULL DEFAULT 'Pending',
  tenant_id       INT NULL,
  submitted_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE payments (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id     INT NULL,
  room_id       INT NULL,
  month         CHAR(7) NOT NULL,          -- 'YYYY-MM'
  amount        DECIMAL(10,2) NOT NULL,
  due_date      DATE,
  status        ENUM('Unpaid','Pending Verification','Paid','Rejected') NOT NULL DEFAULT 'Unpaid',
  reference     VARCHAR(80),
  proof_url     VARCHAR(500),
  submitted_at  DATE,
  verified_at   DATE,
  created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_tenant_month (tenant_id, month),
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE SET NULL,
  FOREIGN KEY (room_id)   REFERENCES rooms(id)   ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE settings (
  id                INT PRIMARY KEY DEFAULT 1,
  house_name        VARCHAR(120),
  gcash_name        VARCHAR(120),
  gcash_number      VARCHAR(30),
  gcash_qr_url      VARCHAR(500),
  payment_deadline  TINYINT DEFAULT 5
) ENGINE=InnoDB;

INSERT INTO settings (id, house_name, gcash_name, gcash_number, payment_deadline)
VALUES (1, 'BrotherHood BH', 'BrotherHood BH Landlady', '0917 123 4567', 5);