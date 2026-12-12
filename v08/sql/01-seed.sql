-- throwaway local data only
CREATE TABLE items (id int PRIMARY KEY, name text NOT NULL, price_cents int NOT NULL);
INSERT INTO items SELECT g, 'item ' || g, 100 + (g * 37) % 9000 FROM generate_series(1, 100000) g;
ANALYZE items;
