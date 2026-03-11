-- 🔻 1. CLEANUP (Optional: Drops tables if they already exist to start fresh)
DROP TABLE IF EXISTS fact_traffic CASCADE;
DROP TABLE IF EXISTS dim_attack CASCADE;
DROP TABLE IF EXISTS dim_time CASCADE;

-- 🔻 2. CREATE DIMENSION TABLE: DIM_TIME
-- Based on image_fcc907.png
CREATE TABLE dim_time (
    time_id INTEGER PRIMARY KEY,           -- 🔑 Primary Key
    time_value VARCHAR(50),                -- e.g., "2017-07-05 14:30:00"
    hour INTEGER,                          -- e.g., 14
    day VARCHAR(20),                       -- e.g., "Wednesday"
    month VARCHAR(20),                     -- e.g., "July"
    year INTEGER,                          -- e.g., 2017
    is_weekend BOOLEAN                     -- e.g., true/false
);

-- 🔻 3. CREATE DIMENSION TABLE: DIM_ATTACK
-- Based on image_fcc8cf.png
CREATE TABLE dim_attack (
    attack_id INTEGER PRIMARY KEY,         -- 🔑 Primary Key
    attack_name VARCHAR(255)               -- e.g., "DoS Hulk", "BENIGN"
);

-- 🔻 4. CREATE FACT TABLE: FACT_TRAFFIC
-- Based on image_fccbb1.png
CREATE TABLE fact_traffic (
    fact_id INTEGER PRIMARY KEY,           -- 🔑 Primary Key
    time_id INTEGER,                       -- 🗝️ FK to dim_time
    attack_id INTEGER,                     -- 🗝️ FK to dim_attack
    flow_duration BIGINT,                  -- Large integer for duration
    total_fwd_packets INTEGER,
    total_backward_packets INTEGER,
    flow_bytes_per_sec DOUBLE PRECISION,   -- Float for high precision
    flow_packets_per_sec DOUBLE PRECISION,
    avg_packet_size DOUBLE PRECISION,
    direction_ratio DOUBLE PRECISION,
    syn_flag_count INTEGER,

    -- Constraint: Connect to dim_time
    CONSTRAINT fk_time
      FOREIGN KEY(time_id) 
      REFERENCES dim_time(time_id),

    -- Constraint: Connect to dim_attack
    CONSTRAINT fk_attack
      FOREIGN KEY(attack_id) 
      REFERENCES dim_attack(attack_id)
);

-- 🔻 5. VERIFICATION (Optional)
SELECT 'Tables Created Successfully' AS status;