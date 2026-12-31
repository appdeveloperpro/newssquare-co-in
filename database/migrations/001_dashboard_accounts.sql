CREATE TABLE IF NOT EXISTS `ns_admin_accounts` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `email` varchar(190) NOT NULL,
  `display_name` varchar(120) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role` enum('super_admin','admin') NOT NULL,
  `status` enum('active','disabled') NOT NULL DEFAULT 'active',
  `session_version` int unsigned NOT NULL DEFAULT '1',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `last_login_at` datetime DEFAULT NULL,
  `password_changed_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`),
  KEY `role_status` (`role`,`status`),
  KEY `last_login_at` (`last_login_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ns_admin_activity` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `actor_user_id` bigint unsigned DEFAULT NULL,
  `action` varchar(64) NOT NULL,
  `entity_type` varchar(48) NOT NULL,
  `entity_id` varchar(96) DEFAULT NULL,
  `summary` varchar(255) NOT NULL,
  `details` text,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `created_at` (`created_at`),
  KEY `actor_created` (`actor_user_id`,`created_at`),
  KEY `entity` (`entity_type`,`entity_id`),
  CONSTRAINT `ns_admin_activity_actor_fk`
    FOREIGN KEY (`actor_user_id`) REFERENCES `ns_admin_accounts` (`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ns_admin_notifications` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `recipient_user_id` bigint unsigned NOT NULL,
  `actor_user_id` bigint unsigned DEFAULT NULL,
  `event_type` varchar(64) NOT NULL,
  `title` varchar(120) NOT NULL,
  `message` varchar(255) NOT NULL,
  `href` varchar(512) NOT NULL DEFAULT '/admin/activity',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `read_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `recipient_unread` (`recipient_user_id`,`read_at`,`created_at`),
  KEY `created_at` (`created_at`),
  CONSTRAINT `ns_admin_notifications_recipient_fk`
    FOREIGN KEY (`recipient_user_id`) REFERENCES `ns_admin_accounts` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `ns_admin_notifications_actor_fk`
    FOREIGN KEY (`actor_user_id`) REFERENCES `ns_admin_accounts` (`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
