-- Auto-creates the three databases needed by each service.
-- Each service also runs CREATE TABLE IF NOT EXISTS on startup.

CREATE DATABASE IF NOT EXISTS user_service_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS marketplace_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS order_service_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Grant permissions to root (already has all permissions, this is a safety net)
GRANT ALL PRIVILEGES ON user_service_db.* TO 'root'@'%';
GRANT ALL PRIVILEGES ON marketplace_db.* TO 'root'@'%';
GRANT ALL PRIVILEGES ON order_service_db.* TO 'root'@'%';
FLUSH PRIVILEGES;
