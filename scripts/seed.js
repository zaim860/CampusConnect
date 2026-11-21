const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function seed() {
  console.log('Seeding data for new schema with remarks...');

  try {
    // 1. Seed Lookup Categories
    await pool.query(`
      INSERT INTO expense_category (expense_category_name) VALUES 
      ('Ingredients'), ('Utilities'), ('Equipment');
    `);
    
    await pool.query(`
      INSERT INTO stall_category (stall_category_name) VALUES 
      ('Rice'), ('Noodles'), ('Western'), ('Drinks'), ('Snacks'), ('Desserts');
    `);
    
    await pool.query(`
      INSERT INTO food_category (food_category_name) VALUES 
      ('Rice'), ('Noodles'), ('Western'), ('Drinks'), ('Snacks'), ('Desserts');
    `);

    // 2. Seed Food Courts
    await pool.query(`
      INSERT INTO food_court (food_court_name) VALUES 
      ('FC1'), ('FC2'), ('FC3'), ('FC4'), ('FC5'), ('FC6');
    `);

    // 3. Seed Member (edbertkhe is ID 1)
    const memberResult = await pool.query(`
      INSERT INTO member (username, email, password_hash, is_active) VALUES 
      ('edbertkhe', 'edbertkhe@email.com', '11111111', true)
      RETURNING member_id;
    `);
    const edbertId = memberResult.rows[0].member_id;

    // 4. Seed Wallet
    const walletResult = await pool.query(`
      INSERT INTO wallet (member_id, wallet_balance) VALUES ($1, 150.00) RETURNING wallet_id;
    `, [edbertId]);
    const edbertWalletId = walletResult.rows[0].wallet_id;

    // 5. Seed Stalls
    const stallResult = await pool.query(`
        INSERT INTO stall (
            stall_category_id,
            food_court_id,
            stall_name,
            stall_description,
            stall_image,
            stall_location,
            opening_time,
            closing_time,
            is_active
        ) VALUES
        (1, 1, 'Ah Seng Chicken Rice',
            'Authentic chicken rice with fragrant rice and tender chicken.',
            'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80',
            'FC1', '08:00:00', '20:00:00', TRUE),

        (2, 1, 'Noodle Junction',
            'A variety of local noodle dishes prepared fresh.',
            'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80',
            'FC1', '08:00:00', '20:00:00', TRUE),

        (4, 1, 'Chill & Sip',
            'Refreshing drinks to enjoy throughout the day.',
            'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=800&q=80',
            'FC1', '08:00:00', '20:00:00', TRUE),

        (3, 2, 'Grill & Co.',
            'Western favourites including grilled meats and pasta.',
            'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80',
            'FC2', '09:00:00', '20:00:00', TRUE),

        (1, 2, 'Rice Bowl Corner',
            'Affordable rice bowls with a variety of toppings.',
            'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=800&q=80',
            'FC2', '08:00:00', '20:00:00', TRUE),

        (5, 2, 'Snack Stop',
            'Quick snacks and light bites for students.',
            'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=80',
            'FC2', '08:00:00', '20:00:00', TRUE),

        (2, 3, 'Tokyo Ramen House',
            'Japanese-inspired ramen and noodle dishes.',
            'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80',
            'FC3', '09:00:00', '20:00:00', TRUE),

        (6, 3, 'Sweet Treats',
            'Delicious desserts and sweet treats.',
            'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=800&q=80',
            'FC3', '09:00:00', '20:00:00', TRUE),

        (4, 3, 'Fresh Sip',
            'Freshly prepared juices and beverages.',
            'https://images.unsplash.com/photo-1600271886742-f049cd451bba?auto=format&fit=crop&w=800&q=80',
            'FC3', '08:00:00', '20:00:00', TRUE),

        (2, 4, 'Wok Hei Express',
            'Traditional wok-fried noodle dishes.',
            'https://images.unsplash.com/photo-1555126634-323283e090fa?auto=format&fit=crop&w=800&q=80',
            'FC4', '08:00:00', '20:00:00', TRUE),

        (3, 4, 'Western Bites',
            'Classic Western meals for a satisfying lunch.',
            'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80',
            'FC4', '09:00:00', '20:00:00', TRUE),

        (5, 4, 'Crispy Corner',
            'Crispy fried snacks and sides.',
            'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=80',
            'FC4', '08:00:00', '20:00:00', TRUE),

        (2, 5, 'Mala Noodle House',
            'Spicy mala noodles with a choice of ingredients.',
            'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80',
            'FC5', '09:00:00', '20:00:00', TRUE),

        (4, 5, 'Bubble Tea Station',
            'Bubble tea and other refreshing beverages.',
            'https://images.unsplash.com/photo-1558857563-b371033873b8?auto=format&fit=crop&w=800&q=80',
            'FC5', '09:00:00', '20:00:00', TRUE),

        (6, 5, 'Dessert Paradise',
            'A selection of desserts to satisfy your cravings.',
            'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=800&q=80',
            'FC5', '09:00:00', '20:00:00', TRUE),

        (1, 6, 'Chicken Rice House',
            'Traditional chicken rice served with homemade sauces.',
            'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80',
            'FC6', '08:00:00', '20:00:00', TRUE),

        (3, 6, 'Burger Factory',
            'Freshly prepared burgers and Western favourites.',
            'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80',
            'FC6', '09:00:00', '20:00:00', TRUE),

        (5, 6, 'Quick Bites',
            'A variety of convenient snacks and light meals.',
            'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=80',
            'FC6', '08:00:00', '20:00:00', FALSE)

        RETURNING stall_id;
    `);

    // 6. Seed Food Items
    const foodResult = await pool.query(`
        INSERT INTO food_item (
            stall_id,
            food_category_id,
            food_name,
            food_short_description,
            food_long_description,
            food_image,
            price,
            is_available
        ) VALUES

        -- STALL 1: Ah Seng Chicken Rice
        (
            $1, 1,
            'Chicken Rice',
            'Steamed chicken with fragrant rice.',
            'Steamed chicken served with fragrant rice, fresh cucumber and homemade chilli sauce.',
            'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80',
            4.50,
            true
        ),
        (
            $1, 1,
            'Roasted Chicken Rice',
            'Roasted chicken served with fragrant rice.',
            'Tender roasted chicken served with fragrant rice and a delicious homemade sauce.',
            'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=800&q=80',
            5.00,
            true
        ),

        -- STALL 2: Noodle Junction
        (
            $2, 2,
            'Wanton Noodles',
            'Egg noodles served with wantons.',
            'Springy egg noodles served with delicious wantons and fresh vegetables.',
            'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80',
            4.50,
            true
        ),
        (
            $2, 2,
            'Laksa',
            'Rice noodles in a coconut curry broth.',
            'Rice noodles served in a rich and creamy coconut curry broth with aromatic spices.',
            'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80',
            5.00,
            true
        ),

        -- STALL 3: Chill & Sip
        (
            $3, 4,
            'Iced Lemon Tea',
            'Refreshing lemon tea served chilled.',
            'A refreshing blend of tea and lemon served over ice, perfect for a hot day.',
            'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=800&q=80',
            2.00,
            true
        ),
        (
            $3, 4,
            'Iced Milo',
            'Chocolate malt drink served with ice.',
            'A delicious chocolate malt beverage mixed with milk and served chilled.',
            'https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=800&q=80',
            2.50,
            true
        ),

        -- STALL 4: Grill & Co.
        (
            $4, 3,
            'Fish and Chips',
            'Crispy battered fish served with fries.',
            'Golden battered fish served with crispy fries and a side of sauce.',
            'https://images.unsplash.com/photo-1579208030886-b937da0925dc?auto=format&fit=crop&w=800&q=80',
            6.50,
            true
        ),
        (
            $4, 3,
            'Chicken Chop',
            'Grilled chicken chop with sauce and sides.',
            'Juicy grilled chicken chop served with flavourful sauce and a selection of sides.',
            'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80',
            6.00,
            true
        ),

        -- STALL 5: Rice Bowl Corner
        (
            $5, 1,
            'Nasi Lemak',
            'Coconut rice with egg, peanuts and ikan bilis.',
            'Fragrant coconut rice served with egg, crispy ikan bilis, peanuts and sambal.',
            'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=800&q=80',
            4.50,
            true
        ),
        (
            $5, 1,
            'Nasi Ayam',
            'Rice served with seasoned chicken.',
            'A satisfying rice meal served with seasoned chicken and homemade chilli sauce.',
            'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80',
            5.50,
            true
        ),

        -- STALL 6: Snack Stop
        (
            $6, 5,
            'French Fries',
            'Crispy golden fries served hot.',
            'Golden potato fries lightly salted and fried until crispy. Perfect as a snack or side dish.',
            'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=80',
            3.00,
            true
        ),
        (
            $6, 5,
            'Chicken Nuggets',
            'Crispy chicken nuggets with dipping sauce.',
            'Bite-sized chicken nuggets coated in crispy golden breadcrumbs and served with dipping sauce.',
            'https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=800&q=80',
            4.00,
            true
        ),

        -- STALL 7: Tokyo Ramen House
        (
            $7, 2,
            'Tom Yum Noodles',
            'Noodles in a spicy and sour tom yum broth.',
            'Noodles served in a flavourful tom yum broth with a balance of spicy and sour flavours.',
            'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80',
            5.50,
            true
        ),
        (
            $7, 2,
            'Beef Noodle Soup',
            'Noodles served with tender beef.',
            'A comforting bowl of noodles served with tender beef slices in a rich savoury broth.',
            'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80',
            6.00,
            true
        ),

        -- STALL 8: Sweet Treats
        (
            $8, 6,
            'Chocolate Waffle',
            'Fresh waffle topped with chocolate.',
            'A freshly prepared waffle with a soft centre and crispy edges, topped with rich chocolate sauce.',
            'https://images.unsplash.com/photo-1562376552-0d160a2f238d?auto=format&fit=crop&w=800&q=80',
            4.00,
            true
        ),
        (
            $8, 6,
            'Ice Cream Sundae',
            'Ice cream topped with sweet sauce.',
            'Creamy ice cream topped with delicious sweet sauce for a refreshing dessert.',
            'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=800&q=80',
            3.50,
            true
        ),

        -- STALL 9: Fresh Sip
        (
            $9, 4,
            'Fresh Orange Juice',
            'Freshly squeezed orange juice.',
            'Fresh oranges squeezed to create a naturally sweet and refreshing drink.',
            'https://images.unsplash.com/photo-1600271886742-f049cd451bba?auto=format&fit=crop&w=800&q=80',
            3.00,
            true
        ),
        (
            $9, 4,
            'Iced Coffee',
            'Coffee served chilled over ice.',
            'A smooth and refreshing coffee beverage served over ice.',
            'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80',
            2.50,
            true
        ),

        -- STALL 10: Wok Hei Express
        (
            $10, 2,
            'Fried Hokkien Mee',
            'Stir-fried noodles with seafood and egg.',
            'Traditional Hokkien mee stir-fried with seafood, egg and a rich savoury sauce.',
            'https://images.unsplash.com/photo-1555126634-323283e090fa?auto=format&fit=crop&w=800&q=80',
            5.00,
            true
        ),
        (
            $10, 2,
            'Fried Kway Teow',
            'Stir-fried flat rice noodles with egg.',
            'Flat rice noodles stir-fried with egg and vegetables for a delicious local favourite.',
            'https://images.unsplash.com/photo-1555126634-323283e090fa?auto=format&fit=crop&w=800&q=80',
            4.50,
            true
        ),

        -- STALL 11: Western Bites
        (
            $11, 3,
            'Chicken Burger',
            'Chicken patty served with fresh vegetables.',
            'A juicy chicken patty served in a toasted burger bun with fresh lettuce and vegetables.',
            'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80',
            5.50,
            true
        ),
        (
            $11, 3,
            'Beef Burger',
            'Beef patty served with fresh vegetables.',
            'A flavourful beef patty served in a toasted burger bun with fresh lettuce and vegetables.',
            'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80',
            6.50,
            true
        ),

        -- STALL 12: Crispy Corner
        (
            $12, 5,
            'Curry Puff',
            'Flaky pastry filled with curried potato.',
            'A golden flaky pastry filled with seasoned curried potato, perfect for a quick snack.',
            'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80',
            1.80,
            true
        ),
        (
            $12, 5,
            'Spring Rolls',
            'Crispy rolls filled with vegetables.',
            'Crunchy spring rolls filled with seasoned vegetables and fried until golden brown.',
            'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80',
            2.50,
            true
        ),

        -- STALL 13: Mala Noodle House
        (
            $13, 2,
            'Mala Noodles',
            'Noodles cooked in a spicy mala sauce.',
            'Noodles tossed in a rich and spicy mala sauce with aromatic Sichuan spices.',
            'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80',
            5.50,
            true
        ),
        (
            $13, 2,
            'Beef Mala Noodles',
            'Spicy mala noodles served with beef.',
            'Spicy mala noodles topped with tender beef slices for a satisfying and flavourful meal.',
            'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80',
            6.00,
            true
        ),

        -- STALL 14: Bubble Tea Station
        (
            $14, 4,
            'Bubble Milk Tea',
            'Milk tea served with chewy tapioca pearls.',
            'A creamy milk tea beverage mixed with chewy tapioca pearls and served chilled.',
            'https://images.unsplash.com/photo-1558857563-b371033873b8?auto=format&fit=crop&w=800&q=80',
            3.50,
            true
        ),
        (
            $14, 4,
            'Iced Peach Tea',
            'Refreshing peach tea served over ice.',
            'A fruity peach tea beverage served chilled over ice for a refreshing drink.',
            'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=800&q=80',
            2.50,
            true
        ),

        -- STALL 15: Dessert Paradise
        (
            $15, 6,
            'Mango Pudding',
            'Smooth mango pudding served chilled.',
            'A sweet and creamy mango pudding made with mango flavour and served chilled.',
            'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=800&q=80',
            3.00,
            true
        ),
        (
            $15, 6,
            'Chocolate Brownie',
            'Rich and moist chocolate brownie.',
            'A rich chocolate brownie with a soft and moist centre, perfect for dessert lovers.',
            'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=800&q=80',
            3.50,
            true
        ),

        -- STALL 16: Chicken Rice House
        (
            $16, 1,
            'Sambal Fried Rice',
            'Fried rice cooked with spicy sambal.',
            'Fragrant fried rice stir-fried with spicy sambal for a bold and flavourful meal.',
            'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80',
            4.50,
            true
        ),
        (
            $16, 2,
            'Seafood Mee Goreng',
            'Fried noodles cooked with seafood and spices.',
            'Noodles stir-fried with seafood and aromatic spices for a satisfying local dish.',
            'https://images.unsplash.com/photo-1555126634-323283e090fa?auto=format&fit=crop&w=800&q=80',
            5.50,
            true
        ),

        -- STALL 17: Burger Factory
        (
            $17, 3,
            'Chicken Cutlet',
            'Crispy chicken cutlet served with sides.',
            'A golden crispy chicken cutlet served with delicious sides for a filling meal.',
            'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80',
            6.00,
            true
        ),
        (
            $17, 4,
            'Iced Peach Tea',
            'Refreshing peach tea served over ice.',
            'A fruity and refreshing peach tea served chilled over ice.',
            'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=800&q=80',
            2.50,
            true
        ),

        -- STALL 18: Quick Bites
        (
            $18, 5,
            'Cheese Fries',
            'Crispy fries topped with melted cheese.',
            'Golden crispy fries covered with melted cheese for a delicious savoury snack.',
            'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=80',
            4.00,
            true
        ),
        (
            $18, 6,
            'Pancakes',
            'Soft pancakes served with sweet toppings.',
            'Fluffy pancakes served with sweet toppings for a satisfying dessert or snack.',
            'https://images.unsplash.com/photo-1528207776546-365bb710ee93?auto=format&fit=crop&w=800&q=80',
            4.50,
            true
        )

        RETURNING food_id;
    `, [
        stallResult.rows[0].stall_id,
        stallResult.rows[1].stall_id,
        stallResult.rows[2].stall_id,
        stallResult.rows[3].stall_id,
        stallResult.rows[4].stall_id,
        stallResult.rows[5].stall_id,
        stallResult.rows[6].stall_id,
        stallResult.rows[7].stall_id,
        stallResult.rows[8].stall_id,
        stallResult.rows[9].stall_id,
        stallResult.rows[10].stall_id,
        stallResult.rows[11].stall_id,
        stallResult.rows[12].stall_id,
        stallResult.rows[13].stall_id,
        stallResult.rows[14].stall_id,
        stallResult.rows[15].stall_id,
        stallResult.rows[16].stall_id,
        stallResult.rows[17].stall_id
    ]);

    const foods = foodResult.rows;

    // 7. Seed Active Cart WITH Remarks
    const cartResult = await pool.query(`
      INSERT INTO cart (member_id) VALUES ($1) RETURNING cart_id;
    `, [edbertId]);
    
    await pool.query(`
      INSERT INTO cart_item (cart_id, food_id, quantity, remarks) VALUES 
      ($1, $2, 2, 'No chili, extra cucumber please'),
      ($1, $3, 1, '')
    `, [cartResult.rows[0].cart_id, foods[0].food_id, foods[1].food_id]);

    // 8. Seed Orders - PREPARING (order 1: Chicken Rice x2)
    const prepOrder = await pool.query(`INSERT INTO sale_order (member_id, total_amount, status) VALUES ($1, 9.00, 'PREPARING') RETURNING order_id;`, [edbertId]);
    await pool.query(`INSERT INTO sale_order_item (order_id, food_id, quantity, unit_price, subtotal) VALUES ($1, $2, 2, 4.50, 9.00);`, [prepOrder.rows[0].order_id, foods[0].food_id]);

    await pool.query(`
      INSERT INTO transaction (wallet_id, order_id, trsc_type, trsc_amt, description) VALUES
      ($1, $2, 'PURCHASE', 9.00, 'Payment for order')
    `, [edbertWalletId, prepOrder.rows[0].order_id]);

    // 9. Seed Orders - COMPLETED (order 2: Wanton Noodles + Fish and Chips, 2 days ago)
    const completedOrder = await pool.query(`
      INSERT INTO sale_order (member_id, order_date, total_amount, status)
      VALUES ($1, NOW() - INTERVAL '2 days', 11.00, 'COMPLETED') RETURNING order_id;
    `, [edbertId]);

    await pool.query(`
      INSERT INTO sale_order_item (order_id, food_id, quantity, unit_price, subtotal) VALUES
      ($1, $2, 1, 4.50, 4.50),
      ($1, $3, 1, 6.50, 6.50)
    `, [completedOrder.rows[0].order_id, foods[2].food_id, foods[6].food_id]);

    await pool.query(`
      INSERT INTO transaction (wallet_id, order_id, trsc_type, trsc_amt, description, date_of_trsc) VALUES
      ($1, $2, 'PURCHASE', 11.00, 'Payment for order', NOW() - INTERVAL '2 days')
    `, [edbertWalletId, completedOrder.rows[0].order_id]);

    // 10. Seed Orders - CANCELLED (order 3: French Fries x2, 1 day ago, paid then refunded)
    const cancelledOrder = await pool.query(`
      INSERT INTO sale_order (member_id, order_date, total_amount, status)
      VALUES ($1, NOW() - INTERVAL '1 day', 6.00, 'CANCELLED') RETURNING order_id;
    `, [edbertId]);

    await pool.query(`
      INSERT INTO sale_order_item (order_id, food_id, quantity, unit_price, subtotal) VALUES
      ($1, $2, 2, 3.00, 6.00)
    `, [cancelledOrder.rows[0].order_id, foods[10].food_id]);

    await pool.query(`
      INSERT INTO transaction (wallet_id, order_id, trsc_type, trsc_amt, description, date_of_trsc) VALUES
      ($1, $2, 'PURCHASE', 6.00, 'Payment for order', NOW() - INTERVAL '1 day'),
      ($1, $2, 'REFUND', 6.00, 'Refund for cancelled order', NOW() - INTERVAL '1 day' + INTERVAL '10 minutes')
    `, [edbertWalletId, cancelledOrder.rows[0].order_id]);

    // 11. Seed Orders - REFUND (order 4: Chicken Burger, 3 days ago, refunded 2 days ago)
    const refundOrder = await pool.query(`
      INSERT INTO sale_order (member_id, order_date, total_amount, status)
      VALUES ($1, NOW() - INTERVAL '3 days', 5.50, 'REFUND') RETURNING order_id;
    `, [edbertId]);

    await pool.query(`
      INSERT INTO sale_order_item (order_id, food_id, quantity, unit_price, subtotal) VALUES
      ($1, $2, 1, 5.50, 5.50)
    `, [refundOrder.rows[0].order_id, foods[20].food_id]);

    await pool.query(`
      INSERT INTO transaction (wallet_id, order_id, trsc_type, trsc_amt, description, date_of_trsc) VALUES
      ($1, $2, 'PURCHASE', 5.50, 'Payment for order', NOW() - INTERVAL '3 days'),
      ($1, $2, 'REFUND', 5.50, 'Refund for order', NOW() - INTERVAL '2 days')
    `, [edbertWalletId, refundOrder.rows[0].order_id]);

    console.log('Database seeded successfully!');
  } catch (err) {
    console.error('Seeding error:', err);
    throw err; 
  }
}

seed().then(() => pool.end()).catch((err) => {
    console.error('Seeding failed:', err);
    pool.end();
    process.exit(1);
});