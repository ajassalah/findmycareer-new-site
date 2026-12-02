/**
 * Versioned schema migrations. Append new entries; never edit an applied one.
 * Compatible with MySQL 8+ and MariaDB 10.5+.
 */
export type Migration = { id: number; name: string; statements: string[] };

const TABLE_OPTS = "ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";

export const MIGRATIONS: Migration[] = [
  {
    id: 1,
    name: "initial_cms_schema",
    statements: [
      `CREATE TABLE IF NOT EXISTS cms_users (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        email VARCHAR(191) NOT NULL UNIQUE,
        name VARCHAR(191) NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        role ENUM('admin','editor') NOT NULL DEFAULT 'editor',
        last_login_at DATETIME NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ${TABLE_OPTS}`,
      `CREATE TABLE IF NOT EXISTS cms_sessions (
        id CHAR(64) PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL,
        expires_at DATETIME NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_sessions_user (user_id),
        INDEX idx_sessions_expiry (expires_at),
        CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES cms_users(id) ON DELETE CASCADE
      ) ${TABLE_OPTS}`,
      `CREATE TABLE IF NOT EXISTS cms_authors (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(191) NOT NULL,
        slug VARCHAR(191) NOT NULL UNIQUE,
        job_title VARCHAR(191) NULL,
        credentials VARCHAR(255) NULL,
        bio TEXT NULL,
        avatar_url VARCHAR(512) NULL,
        profile_url VARCHAR(512) NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ${TABLE_OPTS}`,
      `CREATE TABLE IF NOT EXISTS cms_media (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        url VARCHAR(512) NOT NULL,
        storage_path VARCHAR(512) NOT NULL,
        original_name VARCHAR(255) NOT NULL,
        mime VARCHAR(100) NOT NULL,
        size INT UNSIGNED NOT NULL,
        width INT UNSIGNED NULL,
        height INT UNSIGNED NULL,
        alt VARCHAR(255) NULL,
        uploaded_by INT UNSIGNED NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_media_created (created_at),
        CONSTRAINT fk_media_user FOREIGN KEY (uploaded_by) REFERENCES cms_users(id) ON DELETE SET NULL
      ) ${TABLE_OPTS}`,
      `CREATE TABLE IF NOT EXISTS cms_posts (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        slug VARCHAR(191) NOT NULL UNIQUE,
        title VARCHAR(255) NOT NULL,
        excerpt TEXT NULL,
        content LONGTEXT NULL,
        category VARCHAR(100) NULL,
        cover_image VARCHAR(512) NULL,
        cover_image_alt VARCHAR(255) NULL,
        meta_title VARCHAR(255) NULL,
        meta_description VARCHAR(320) NULL,
        primary_keyword VARCHAR(191) NULL,
        author_id INT UNSIGNED NULL,
        reviewer_id INT UNSIGNED NULL,
        read_time INT UNSIGNED NOT NULL DEFAULT 5,
        noindex TINYINT(1) NOT NULL DEFAULT 0,
        status ENUM('draft','published') NOT NULL DEFAULT 'draft',
        draft LONGTEXT NULL COMMENT 'JSON of unpublished edits (Sanity-style draft overlay)',
        published_at DATETIME NULL,
        modified_at DATETIME NULL COMMENT 'Last time published content changed',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        draft_updated_at DATETIME NULL,
        INDEX idx_posts_status (status, published_at),
        CONSTRAINT fk_posts_author FOREIGN KEY (author_id) REFERENCES cms_authors(id) ON DELETE SET NULL,
        CONSTRAINT fk_posts_reviewer FOREIGN KEY (reviewer_id) REFERENCES cms_authors(id) ON DELETE SET NULL
      ) ${TABLE_OPTS}`,
      `CREATE TABLE IF NOT EXISTS cms_post_revisions (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        post_id INT UNSIGNED NOT NULL,
        snapshot LONGTEXT NOT NULL,
        action VARCHAR(32) NOT NULL,
        created_by INT UNSIGNED NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_revisions_post (post_id, created_at),
        CONSTRAINT fk_revisions_post FOREIGN KEY (post_id) REFERENCES cms_posts(id) ON DELETE CASCADE,
        CONSTRAINT fk_revisions_user FOREIGN KEY (created_by) REFERENCES cms_users(id) ON DELETE SET NULL
      ) ${TABLE_OPTS}`,
    ],
  },
  {
    id: 2,
    name: "post_keywords",
    statements: [`ALTER TABLE cms_posts ADD COLUMN keywords VARCHAR(500) NULL AFTER primary_keyword`],
  },
];
