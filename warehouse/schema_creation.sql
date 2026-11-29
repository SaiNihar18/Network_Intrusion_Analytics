-- Star schema for the network intrusion data warehouse.
-- Executed by etl/etl_pipeline.py on every run, and can also be run by hand in psql.

DROP TABLE IF EXISTS fact_traffic CASCADE;
DROP TABLE IF EXISTS dim_attack CASCADE;
DROP TABLE IF EXISTS dim_time CASCADE;
DROP TABLE IF EXISTS dim_protocol CASCADE;

-- Dimension - time (synthetic timeline, one row per flow)
CREATE TABLE dim_time (
    time_id     SERIAL PRIMARY KEY,
    time_value  VARCHAR(50),     -- 2017-07-03 14 30 00 style timestamp text
    hour        INTEGER,         -- 0 to 23
    day         VARCHAR(20),     -- Monday ... Sunday
    month       VARCHAR(20),
    year        INTEGER,
    is_weekend  BOOLEAN
);

-- Dimension - attack label
CREATE TABLE dim_attack (
    attack_id   SERIAL PRIMARY KEY,
    attack_name VARCHAR(255) UNIQUE   -- BENIGN, DDoS, PortScan, ...
);

-- Fact - one row per network flow
CREATE TABLE fact_traffic (
    fact_id                SERIAL PRIMARY KEY,
    time_id                INTEGER REFERENCES dim_time(time_id),
    attack_id              INTEGER REFERENCES dim_attack(attack_id),
    flow_duration          BIGINT,             -- microseconds
    total_fwd_packets      INTEGER,
    total_backward_packets INTEGER,
    flow_bytes_per_sec     DOUBLE PRECISION,
    flow_packets_per_sec   DOUBLE PRECISION,
    avg_packet_size        DOUBLE PRECISION,   -- bytes per packet
    direction_ratio        DOUBLE PRECISION    -- forward / (backward + 1)
);
