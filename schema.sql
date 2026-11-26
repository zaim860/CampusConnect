-- 1. Safely drop existing tables using CASCADE
DROP TABLE IF EXISTS favourite_food CASCADE;
DROP TABLE IF EXISTS stall_feedback CASCADE;
DROP TABLE IF EXISTS transaction CASCADE;
DROP TABLE IF EXISTS sale_order_item CASCADE;
DROP TABLE IF EXISTS sale_order CASCADE;
DROP TABLE IF EXISTS cart_item CASCADE;
DROP TABLE IF EXISTS cart CASCADE;
DROP TABLE IF EXISTS food_item CASCADE;
DROP TABLE IF EXISTS stall CASCADE;
DROP TABLE IF EXISTS wallet CASCADE;
DROP TABLE IF EXISTS food_court CASCADE;
DROP TABLE IF EXISTS member CASCADE;
DROP TABLE IF EXISTS food_category CASCADE;
DROP TABLE IF EXISTS stall_category CASCADE;
DROP TABLE IF EXISTS expense_category CASCADE;

-- 2. Create lookup tables
CREATE TABLE stall_category (
    stall_category_id SERIAL PRIMARY KEY,
    stall_category_name VARCHAR(100) NOT NULL
);

CREATE TABLE food_category (
    food_category_id SERIAL PRIMARY KEY,
    food_category_name VARCHAR(100) NOT NULL
);

CREATE TABLE expense_category (
    expense_category_id SERIAL PRIMARY KEY,
    expense_category_name VARCHAR(100) NOT NULL
);

-- 3. Create core tables
CREATE TABLE member (
    member_id SERIAL PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    stripe_customer_id VARCHAR(255) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    phone_number VARCHAR(16),
    payment_passcode_hash VARCHAR(255),
    profile_picture TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE wallet (
    wallet_id SERIAL PRIMARY KEY,
    member_id INT NOT NULL UNIQUE REFERENCES member(member_id) ON DELETE CASCADE,
    wallet_balance DECIMAL(10, 2) DEFAULT 0.00,
    weekly_budget DECIMAL(10, 2) DEFAULT 100.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE food_court (
    food_court_id SERIAL PRIMARY KEY,
    food_court_name VARCHAR(3) NOT NULL
);

CREATE TABLE stall (
    stall_id SERIAL PRIMARY KEY,
    stall_category_id INT NOT NULL REFERENCES stall_category(stall_category_id),
    food_court_id INT NOT NULL REFERENCES food_court(food_court_id),
    stall_name VARCHAR(100) NOT NULL,
    stall_description TEXT,
    stall_image VARCHAR(255),
    stall_location VARCHAR(255),
    opening_time TIME,
    closing_time TIME,
    is_active BOOLEAN DEFAULT TRUE
);

-- 4. Create dependent operational tables
CREATE TABLE food_item (
    food_id SERIAL PRIMARY KEY,
    stall_id INT NOT NULL REFERENCES stall(stall_id) ON DELETE CASCADE,
    food_category_id INT NOT NULL REFERENCES food_category(food_category_id),
    food_name VARCHAR(100) NOT NULL,
    food_short_description TEXT,
    food_long_description TEXT,
    food_image VARCHAR(255),
    price DECIMAL(10, 2) NOT NULL,
    is_available BOOLEAN DEFAULT TRUE
);

CREATE TABLE stall_feedback (
    feedback_id SERIAL PRIMARY KEY,
    stall_id INT NOT NULL REFERENCES stall(stall_id) ON DELETE CASCADE,
    member_id INT NOT NULL REFERENCES member(member_id) ON DELETE CASCADE,
    rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE cart (
    cart_id SERIAL PRIMARY KEY,
    member_id INT NOT NULL UNIQUE REFERENCES member(member_id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE cart_item (
    cart_item_id SERIAL PRIMARY KEY,
    cart_id INT NOT NULL REFERENCES cart(cart_id) ON DELETE CASCADE,
    food_id INT NOT NULL REFERENCES food_item(food_id),
    quantity INT NOT NULL DEFAULT 1,
    remarks VARCHAR(255)
);

CREATE TABLE favourite_food (
    favourite_id SERIAL PRIMARY KEY,
    member_id INT NOT NULL REFERENCES member(member_id) ON DELETE CASCADE,
    food_id INT NOT NULL REFERENCES food_item(food_id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (member_id, food_id)
);

CREATE TABLE sale_order (
    order_id SERIAL PRIMARY KEY,
    member_id INT NOT NULL REFERENCES member(member_id),
    order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    total_amount DECIMAL(10, 2) NOT NULL,
    status VARCHAR(20) DEFAULT 'PREPARING' CHECK (status IN ('PREPARING', 'COMPLETED', 'CANCELLED', 'REFUND')),
    refund_remark TEXT,
    refund_photo TEXT
);

CREATE TABLE sale_order_item (
    order_item_id SERIAL PRIMARY KEY,
    order_id INT NOT NULL REFERENCES sale_order(order_id) ON DELETE CASCADE,
    food_id INT NOT NULL REFERENCES food_item(food_id),
    quantity INT NOT NULL,
    unit_price DECIMAL(10, 2) NOT NULL,
    subtotal DECIMAL(10, 2) NOT NULL,
    remarks VARCHAR(255)
);

-- 5. Create financial ledger
CREATE TABLE transaction (
    trsc_id SERIAL PRIMARY KEY,
    wallet_id INT NOT NULL REFERENCES wallet(wallet_id),
    order_id INT NULL REFERENCES sale_order(order_id),
    expense_category_id INT NULL REFERENCES expense_category(expense_category_id),
    stripe_reference_id VARCHAR(255) NULL UNIQUE,
    trsc_type VARCHAR(20) NOT NULL CHECK (trsc_type IN ('TOP_UP', 'WITHDRAWAL', 'PURCHASE', 'REFUND', 'EXPENSE')),
    trsc_amt DECIMAL(10, 2) NOT NULL,
    description TEXT,
    date_of_trsc TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);