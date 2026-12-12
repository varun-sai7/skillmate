CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name VARCHAR(100),
  department VARCHAR(100),
  year INT,
  bio TEXT,
  github_url VARCHAR(255),
  linkedin_url VARCHAR(255),
  role VARCHAR(10) NOT NULL DEFAULT 'student' CHECK (role IN ('student','admin')),
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE otp_codes (
  id SERIAL PRIMARY KEY,
  email VARCHAR(150) NOT NULL,
  code VARCHAR(6) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE skills (
  id SERIAL PRIMARY KEY,
  name VARCHAR(50) UNIQUE NOT NULL
);

CREATE TABLE user_skills (
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_id INT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, skill_id)
);

CREATE TABLE team_posts (
  id SERIAL PRIMARY KEY,
  creator_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(150) NOT NULL,
  description TEXT,
  event_name VARCHAR(150),
  status VARCHAR(10) NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE team_positions (
  id SERIAL PRIMARY KEY,
  post_id INT NOT NULL REFERENCES team_posts(id) ON DELETE CASCADE,
  role_title VARCHAR(100) NOT NULL,
  skill_id INT REFERENCES skills(id),
  filled_by INT REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE applications (
  id SERIAL PRIMARY KEY,
  position_id INT NOT NULL REFERENCES team_positions(id) ON DELETE CASCADE,
  applicant_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT,
  status VARCHAR(10) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected')),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (position_id, applicant_id)
);

INSERT INTO skills (name) VALUES
('HTML'),('CSS'),('JavaScript'),('React'),('Node.js'),('Python'),
('Java'),('C++'),('SQL'),('UI/UX'),('Machine Learning'),('Flutter');