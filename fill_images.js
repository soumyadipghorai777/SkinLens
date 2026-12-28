// Fill Supabase product image_url column with images from downloaded_images folder
// Only fills rows where image_url is null
// Matches images to products by filename patterns

// Read Supabase credentials from .env.local
const fs = require('fs');
const envContent = fs.readFileSync('.env.local', 'utf8');
const envVars = {};
envContent.split('\n').forEach(line => {
  const eqIdx = line.indexOf('=');
  if (eqIdx > 0) {
    envVars[line.substring(0, eqIdx).trim()] = line.substring(eqIdx + 1).trim();
  }
});

const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  envVars.NEXT_PUBLIC_SUPABASE_URL,
  envVars.SUPABASE_SERVICE_ROLE_KEY
);

// Known brand name slugs that appear as prefix in image filenames
// e.g. "beauty-of-joseon-relief-sun-aqua-fresh.jpg" → brand: "beauty-of-joseon"
// Note: re'equil has an apostrophe in its name; handled separately if needed
const KNOWN_BRAND_SLUGS = [
  'beauty-of-joseon',
  'la-roche-posay',
  'bioderma',
  'isdin',
  'dot-key',
  'suncros',
  'episoft',
  'biore',
  'garnier',
  'loreal',
  'neutrogena',
  'cerave',
];

async function main() {
  // Step 1: Get all products with null image_url
  const { data: nullProducts, error: fetchError } = await supabase
    .from('products')
    .select('id, slug, name, short_name, image_url')
    .is('image_url', null);

  if (fetchError) {
    console.error('Error fetching products:', fetchError);
    process.exit(1);
  }

  console.log(`Found ${nullProducts.length} products with null image_url`);

  // Step 2: Get all downloaded images
  const path = require('path');
  const imagesDir = path.join(process.cwd(), 'downloaded_images');

  const imageFiles = fs.readdirSync(imagesDir).filter(f => f.endsWith('.jpg') || f.endsWith('.png') || f.endsWith('.jpeg'));
  console.log(`Found ${imageFiles.length} image files in downloaded_images/`);

  // Step 3: Build mappings
  // imageBySlug: lowercase slug (no ext) → image filename (for exact matches)
  const imageBySlug = {};
  // brandImages: brand slug → array of image filenames where brand is prefix
  const brandImages = {};

  for (const imageFile of imageFiles) {
    const baseName = imageFile.replace(/\.[^/.]+$/, "").toLowerCase();
    imageBySlug[baseName] = imageFile;

    // Check if filename starts with a known brand slug followed by "-"
    for (const brand of KNOWN_BRAND_SLUGS) {
      const brandLower = brand.toLowerCase();
      if (baseName.startsWith(brandLower + '-')) {
        if (!brandImages[brandLower]) brandImages[brandLower] = [];
        // Avoid duplicates
        if (!brandImages[brandLower].includes(imageFile)) {
          brandImages[brandLower].push(imageFile);
        }
        // Only match first known brand (filenames typically have one brand prefix)
        break;
      }
    }
  }

  console.log(`Built image mappings: ${Object.keys(imageBySlug).length} exact, ${Object.keys(brandImages).length} brands`);

  // Step 4: Match products to images
  const updates = [];

  // Build product lookup by lowercase slug
  const productBySlug = {};
  for (const product of nullProducts) {
    productBySlug[product.slug.toLowerCase()] = product;
  }

  // For each product, try matching strategies
  for (const product of nullProducts) {
    let matchedImage = null;
    let matchStrategy = '';

    // Strategy 1: Exact slug match (e.g., "minimalist-multi-vitamin-sunscreen.jpg")
    const slugLower = product.slug.toLowerCase();
    if (imageBySlug[slugLower]) {
      matchedImage = imageBySlug[slugLower];
      matchStrategy = 'exact slug';
    }

    // Strategy 2: Known brand prefix match
    // e.g. product slug "beauty-of-joseon-relief-sun-aqua-fresh" 
    //     matches image "beauty-of-joseon-relief-sun-aqua-fresh.jpg"
    if (!matchedImage) {
      const productBrand = null; // we'll detect from slug
      for (const brand of KNOWN_BRAND_SLUGS) {
        if (slugLower.startsWith(brand.toLowerCase() + '-')) {
          // Found matching brand - use first image with this brand prefix
          const imgList = brandImages[brand.toLowerCase()];
          if (imgList && imgList.length > 0) {
            matchedImage = imgList[0];
            matchStrategy = `brand prefix: ${brand}`;
          }
          break;
        }
      }
    }

    // Strategy 3: Product name word match in filename
    if (!matchedImage) {
      const nameWords = (product.name || '').toLowerCase().split(/\s+/).filter(w => w.length > 2);
      for (const [baseName, imgFile] of Object.entries(imageBySlug)) {
        const descWords = baseName.split('-');
        const matchingWords = nameWords.filter(w => descWords.includes(w));
        if (matchingWords.length >= 2) {
          matchedImage = imgFile;
          matchStrategy = `name word overlap (${matchingWords.slice(0,3).join(',')})`;
          break;
        }
      }
    }

    if (matchedImage) {
      const imagePath = `/downloaded_images/${matchedImage}`;
      updates.push({
        productId: product.id,
        imageUrl: imagePath,
        matchStrategy,
        productSlug: product.slug,
        imageFilename: matchedImage,
      });
      console.log(`✓ ${product.slug} → ${matchedImage} (${matchStrategy})`);
    } else {
      console.log(`✗ No match: ${product.slug} (${product.name?.substring(0,30)})`);
    }
  }

  console.log(`\nPrepared ${updates.length} updates`);

  // Step 5: Batch update the products
  if (updates.length > 0) {
    const BATCH_SIZE = 50;
    for (let i = 0; i < updates.length; i += BATCH_SIZE) {
      const batch = updates.slice(i, i + BATCH_SIZE);
      const { error: updateError } = await supabase
        .from('products')
        .update({ image_url: batch.map(u => u.imageUrl) })
        .in('id', batch.map(u => u.productId));

      if (updateError) {
        console.error('Error updating batch:', updateError.message);
      } else {
        console.log(`Updated batch ${Math.min(i + BATCH_SIZE, updates.length)}/${updates.length}`);
      }
    }
  }

  console.log('\nDone! Verifying...');

  // Step 6: Verify
  const { data: verifyData, error: verifyError } = await supabase
    .from('products')
    .select('id, slug, image_url')
    .is('image_url', null);

  if (verifyError) console.error('Verify error:', verifyError.message);
  else {
    const stillNull = verifyData.length;
    const filled = nullProducts.length - stillNull;
    console.log(`Still null: ${stillNull}, Filled: ${filled}/${nullProducts.length}`);
    console.log('\nSample filled products:');
    const filledProducts = verifyData.filter(p => p.image_url).slice(0, 10);
    filledProducts.forEach(p => {
      console.log(`  - ${p.slug}: ${p.image_url}`);
    });
  }
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
