
ALTER TABLE listings
ADD COLUMN latitude DECIMAL(10,8) NULL,
ADD COLUMN longitude DECIMAL(11,8) NULL;


ALTER TABLE listings
  MODIFY COLUMN status ENUM('draft','pending_review','active','rejected','suspended','rented','archived') NOT NULL DEFAULT 'draft',
  ADD COLUMN adminNote TEXT NULL;

CREATE TABLE admin_audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  adminUserId INT NOT NULL,
  actionType VARCHAR(50) NOT NULL,
  targetType VARCHAR(30) NOT NULL,
  targetId INT NOT NULL,
  previousStatus VARCHAR(30) NULL,
  newStatus VARCHAR(30) NULL,
  reason TEXT NULL,
  caseId INT NULL,
  success BOOLEAN NOT NULL DEFAULT TRUE,
  createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (adminUserId) REFERENCES users(id)
);


