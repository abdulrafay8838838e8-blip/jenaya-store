-- Starting content. Nothing here invents prices, contact details, stock or a founder story.
insert into public.store_settings (instagram_url) values ('https://www.instagram.com/jenaya.pk/');

insert into public.payment_methods (id, name, description, instructions, is_manual, is_enabled, sort_order) values
  ('cod', 'Cash on delivery', 'Pay in cash when your parcel arrives.', '', false, true, 1),
  ('bank_transfer', 'Bank transfer', 'Transfer to our bank account, then upload your receipt.', 'Use your order number as the payment reference, then upload a screenshot or photo of the receipt.', true, false, 2),
  ('jazzcash', 'JazzCash', 'Send to our JazzCash account, then upload your receipt.', 'Send the exact total to the account below, then upload a screenshot of the confirmation.', true, false, 3),
  ('easypaisa', 'Easypaisa', 'Send to our Easypaisa account, then upload your receipt.', 'Send the exact total to the account below, then upload a screenshot of the confirmation.', true, false, 4);

insert into public.homepage_sections (key, heading, body, primary_label, primary_href, secondary_label, secondary_href, sort_order) values
  ('announcement', '', 'Every piece is crocheted by hand', '', '/shop', '', '', 0),
  ('hero', 'Little things, handmade with love.', 'Discover thoughtfully handcrafted crochet pieces made to bring a little more joy into your everyday.', 'Explore the collection', '/shop', 'Discover Jenaya', '/about', 1),
  ('categories', 'Find your little thing', 'Friends to squish, bags to carry, charms to clip on, and tiny shoes for tiny feet.', '', '', '', '', 2),
  ('featured', 'Fresh off the hook', 'A few pieces we are especially fond of right now.', 'See everything', '/shop', '', '', 3),
  ('story', 'One hook, one yarn, one piece at a time', 'Crochet is one of the few crafts that still has to be done by hand, stitch after stitch. That is why no two Jenaya pieces are exactly alike, and why each one feels a little more yours.', 'More about Jenaya', '/about', '', '', 4),
  ('instagram', 'See what we are making', 'New pieces and works in progress go on Instagram first.', 'Follow @jenaya.pk', 'https://www.instagram.com/jenaya.pk/', '', '', 5),
  ('newsletter', 'Hear about new pieces first', 'We write when something new is ready, and not much otherwise.', 'Subscribe', '', '', '', 6);

insert into public.categories (name, slug, description, image_path, sort_order, is_visible) values
  ('Plushies', 'plushies', 'Soft, squishy friends in chunky yarn.', '/assets/cutouts/bunny.webp', 1, true),
  ('Crochet Bags', 'crochet-bags', 'Stars, hearts and granny stitch to carry with you.', '/assets/cutouts/star.webp', 2, true),
  ('Keychains & Charms', 'keychains-charms', 'Cats, strawberries and flowers to clip on to anything.', '/assets/cutouts/strawberry.webp', 3, true),
  ('Baby Shoes', 'baby-shoes', 'Tiny crochet shoes for very small feet.', '/assets/cutouts/shoes.webp', 4, true),
  ('Custom Creations', 'custom-creations', 'Have something particular in mind? Tell us about it.', '/assets/yarn.svg', 5, true),
  -- hidden until there are pieces to put in them
  ('Accessories', 'accessories', 'Small finishing touches, made by hand.', null, 6, false),
  ('Jewellery', 'jewellery', 'Delicate handmade pieces to wear.', null, 7, false);

-- Pieces shown on the Jenaya Instagram page. Prices and stock were not public, so each one is
-- published as "ask for price" until the owner fills those in.
with v(cat, name, slug, short, body, tags, featured, custom, n) as (values
  ('plushies', 'Baby Penguin Plushie', 'baby-penguin-plushie', 'A round little penguin with orange feet and a blue flower.', 'A chunky-yarn penguin with dark flippers, an orange beak and feet, and a blue flower tucked by one ear.', array['penguin','plushie','gift'], true, false, 1),
  ('keychains-charms', 'Strawberry Dream Charm', 'strawberry-dream-charm', 'A red strawberry and a white daisy on a key ring.', 'A crochet strawberry with stitched seeds and a leafy green top, paired with a white and yellow daisy on a metal key ring.', array['strawberry','daisy','keychain'], true, false, 2),
  ('crochet-bags', 'Star Bag', 'star-bag', 'A star-shaped bag in blue and soft white.', 'A star-shaped crochet bag worked outwards in rings of blue and soft white.', array['star','blue','bag'], true, false, 3),
  ('plushies', 'Bunny Plushie', 'bunny-plushie', 'A floppy-eared lilac bunny in dungarees.', 'A chunky-yarn bunny with long floppy ears, a stitched pink nose and lilac dungarees.', array['bunny','plushie','lilac','gift'], true, false, 4),
  ('plushies', 'Bear Plushie', 'bear-plushie', 'A brown bear in pink dungarees.', 'A chunky-yarn brown bear with cream ears, a white muzzle and pink dungarees.', array['bear','plushie','pink','gift'], false, false, 5),
  ('crochet-bags', 'Heart Handbag', 'heart-handbag', 'A cream handbag covered in pink hearts.', 'A cream crochet handbag with pink heart motifs, a ribbed pink edge and a pink strap.', array['heart','pink','bag'], false, false, 6),
  ('keychains-charms', 'Cat Keychains', 'cat-keychains', 'Six sleepy cats, each with its own patches.', 'Small crochet cats with sleepy faces and coloured patches, each on a key ring. Choose your cat.', array['cat','keychain','gift'], false, false, 7),
  ('baby-shoes', 'Bear Shoes', 'bear-shoes', 'White baby shoes with a little bear face.', 'A pair of white crochet baby shoes with a bear face on the toe, a soft cuff and a grey sole.', array['bear','baby','shoes','white'], false, false, 8),
  ('crochet-bags', 'Granny Stitch Shoulder Bag', 'granny-stitch-shoulder-bag', 'A blue and white slouchy bag with a flower clip.', 'A slouchy shoulder bag in blue and white granny stitch, with a blue bow and flower at the front.', array['blue','granny stitch','bag'], false, false, 9),
  ('crochet-bags', 'Star Patch Bag', 'star-patch-bag', 'Six star patches on a navy shoulder bag.', 'A navy shoulder bag made from six white squares, each with a grey star at its centre.', array['star','navy','bag'], false, false, 10)
)
insert into public.products (category_id, name, slug, short_description, description, tags, is_featured, allows_customization, is_published, created_at)
select c.id, v.name, v.slug, v.short, v.body, v.tags, v.featured, v.custom, true, now() - v.n * interval '1 minute'
from v join public.categories c on c.slug = v.cat;

insert into public.product_images (product_id, storage_path, alt, sort_order, is_primary, is_cutout)
select p.id, i.path, i.alt, i.n, i.n = 1, i.path like '%/cutouts/%' from (values
  ('baby-penguin-plushie', '/assets/cutouts/penguin.webp', 'Baby penguin plushie', 1),
  ('baby-penguin-plushie', '/assets/photos/penguin.webp', 'Baby penguin plushie held up in a garden', 2),
  ('strawberry-dream-charm', '/assets/cutouts/strawberry.webp', 'Strawberry and daisy charm', 1),
  ('strawberry-dream-charm', '/assets/photos/strawberry.webp', 'Strawberry and daisy charm resting on an open hand', 2),
  ('star-bag', '/assets/cutouts/star.webp', 'Blue and white star bag', 1),
  ('star-bag', '/assets/photos/star.webp', 'Star bag being carried', 2),
  ('bunny-plushie', '/assets/cutouts/bunny.webp', 'Lilac bunny plushie', 1),
  ('bunny-plushie', '/assets/photos/bunny.webp', 'Bunny plushie on the grass', 2),
  ('bear-plushie', '/assets/cutouts/bear.webp', 'Brown bear plushie in pink dungarees', 1),
  ('bear-plushie', '/assets/photos/bear.webp', 'Bear plushie held in two hands', 2),
  ('heart-handbag', '/assets/cutouts/heart.webp', 'Cream handbag with pink hearts', 1),
  ('heart-handbag', '/assets/photos/heart.webp', 'Heart handbag on the grass', 2),
  ('cat-keychains', '/assets/photos/cats.webp', 'Six crochet cat keychains in a pink tin', 1),
  ('cat-keychains', '/assets/cutouts/cat-pink.webp', 'Pink cat keychain', 2),
  ('cat-keychains', '/assets/cutouts/cat-blue.webp', 'Blue cat keychain', 3),
  ('cat-keychains', '/assets/cutouts/cat-yellow.webp', 'Yellow cat keychain', 4),
  ('bear-shoes', '/assets/cutouts/shoes.webp', 'White bear baby shoes', 1),
  ('bear-shoes', '/assets/photos/shoes.webp', 'Bear baby shoes on white fabric', 2),
  ('granny-stitch-shoulder-bag', '/assets/cutouts/blue.webp', 'Blue and white granny stitch bag', 1),
  ('granny-stitch-shoulder-bag', '/assets/photos/blue.webp', 'Granny stitch bag in the park', 2),
  ('star-patch-bag', '/assets/photos/navy.webp', 'Navy bag with six star patches', 1)
) as i(slug, path, alt, n) join public.products p on p.slug = i.slug;

insert into public.product_variants (product_id, color_name, color_hex, sort_order)
select p.id, v.name, v.hex, v.n from (values ('Yellow', '#F0E27A', 1), ('Black', '#2B2A2A', 2), ('Pink', '#F4C6D0', 3),
  ('Green', '#8FCB3F', 4), ('Blue', '#86B3DC', 5), ('Brown', '#8A4B2A', 6)) as v(name, hex, n)
  join public.products p on p.slug = 'cat-keychains';

insert into public.instagram_posts (image_path, caption, link, sort_order)
select '/assets/photos/' || v.f || '.webp', v.c, 'https://www.instagram.com/jenaya.pk/', v.n from (values
  ('heart', 'Heart handbag on the grass', 1), ('strawberry', 'Strawberry and daisy charm', 2), ('blue', 'Granny stitch bag in the park', 3),
  ('cats', 'A tin full of cat keychains', 4), ('star', 'Star bag', 5), ('shoes', 'Bear baby shoes', 6)) as v(f, c, n);

insert into public.content_pages (slug, title, body, is_approved) values
('about', 'About Jenaya', 'Jenaya is a small handmade crochet brand from Pakistan. We make plushies, bags, keychains, charms and baby shoes, one stitch at a time.

## Made by hand
Every piece is crocheted by hand. Small differences in tension and shape are part of that, and they are how you can tell a person made it.

## Made for you
If you have a colour, a size or an idea in mind, ask us. Many pieces can be made to order.

[The owner can add the real story of Jenaya here: who makes the pieces, how it began, and what matters most.]', false),
('faq', 'Questions people ask', '## Are your pieces really handmade?
Yes. Every piece is crocheted by hand.

## Can I ask for a custom colour or design?
Where a product allows it, you will see a box for your request on its page. For anything else, write to us from the contact page.

## How do I pay?
The payment options available right now are shown at checkout. For bank transfer, JazzCash and Easypaisa you upload your receipt, and we check it by hand before confirming.

## How do I follow my order?
Open the order tracking page and enter your order number and phone number.

## How long does delivery take?
[Owner to confirm: usual delivery time inside Pakistan.]

## How do I look after a crochet piece?
[Owner to confirm: washing and care instructions for the yarn used.]', false),
('shipping', 'Shipping policy', '## Where we deliver
[Owner to confirm: cities and areas covered.]

## Delivery charges
The delivery charge is shown in your cart before you order.

## When your order leaves us
Handmade pieces take time. The making time is shown on each product page. [Owner to confirm: courier and usual delivery time after dispatch.]', false),
('returns', 'Returns and exchanges', '## Something wrong with your order?
[Owner to confirm: how many days a customer has to report a damaged or incorrect item, and what happens next.]

## Change of mind
[Owner to confirm: whether change-of-mind returns or exchanges are accepted, and who pays for delivery.]

## Custom orders
[Owner to confirm: whether custom pieces can be returned.]', false),
('privacy', 'Privacy policy', '## What we collect
When you order, we collect your name, phone number, email and delivery address, and your payment receipt if you upload one. If you join the newsletter, we keep your email address.

## What we use it for
We use it to make, deliver and support your order. We do not store card details.

## Who can see it
Only Jenaya''s administrators can see order details. We share your name, phone number and address with the courier so your parcel can reach you.

[Owner to confirm: how long details are kept, and who to contact about them.]', false),
('terms', 'Terms and conditions', '## Orders
An order is confirmed once we have checked it, and for manual payments once we have verified the payment.

## Prices
Prices are in Pakistani rupees. The total shown at checkout is what you pay.

## Handmade pieces
Colours and sizes can vary slightly from the photos because each piece is made by hand.

[Owner to confirm: cancellation terms and any other conditions.]', false);
