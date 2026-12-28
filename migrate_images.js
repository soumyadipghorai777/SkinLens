// Migrate local /downloaded_images/ paths to Supabase Storage URLs
const fs = require('fs');
const path = require('path');
const envContent = fs.readFileSync('.env.local', 'utf8');
const envVars = {};
envContent.split('\n').forEach(line => {
  const eqIdx = line.indexOf('=');
  if (eqIdx > 0) envVars[line.substring(0, eqIdx).trim()] = line.substring(eqIdx + 1).trim();
});

const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(envVars.NEXT_PUBLIC_SUPABASE_URL, envVars.SUPABASE_SERVICE_ROLE_KEY);

async function main() {
  // Step 1: Get all products and their current image_url values
  console.log('Fetching all products...');
  const { data: allProducts, error: fetchError } = await supabase
    .from('products')
    .select('id, slug, name, short_name, image_url')
    .limit(100);  // We'll paginate if needed

  if (fetchError) {
    console.error('Error fetching products:', fetchError.message);
    return;
  }

  console.log(`Fetched ${allProducts.length} products`);

  // Step 2: Identify products with local /downloaded_images/ paths
  const localPathPattern = /^\/downloaded_images\//;
  const productsToMigrate = [];
  const productsAlreadySupabase = [];
  const productsNoImage = [];

  for (const product of allProducts) {
    if (!product.image_url) {
      productsNoImage.push(product);
    } else if (localPathPattern.test(product.image_url)) {
      productsToMigrate.push(product);
    } else if (product.image_url.startsWith('https://')) {
      productsAlreadySupabase.push(product);
    }
  }

  console.log(`\nProducts needing migration (local paths): ${productsToMigrate.length}`);
  console.log(`Products already on Supabase: ${productsAlreadySupabase.length}`);
  console.log(`Products with no image: ${productsNoImage.length}`);

  // Step 3: Build the image URL map from the earlier upload
  // The images were uploaded to Supabase Storage bucket 'product-images'
  // with paths like: products/{filename}
  // Public URLs look like: https://hvhlqzxytwajmlghjrsr.supabase.co/storage/v1/object/public/product-images/products/{filename}

  // We need to map the local filename to the Supabase URL
  // The local path is like /downloaded_images/filename.jpg
  // We need to extract the filename and construct the Supabase URL

  // First, let's get the list of files that were uploaded to Supabase
  const { data: bucketItems, error: bucketError } = await supabase
    .storage
    .from('product-images')
    .list('', { limit: 100 });

  if (bucketError) {
    console.error('Error fetching bucket items:', bucketError.message);
    return;
  }

  // Build a map: lowercase filename (no ext) → Supabase public URL
  const urlMap = {};
  bucketItems.forEach(item => {
    const name = item.name || '';
    // Item name is like "products/filename.jpg" or just "filename.jpg"
    let filename = name;
    if (name.startsWith('products/')) {
      filename = name.substring('products/'.length);
    }
    
    const baseName = filename.replace(/\.[^/.]+$/, "").toLowerCase();
    // Get public URL pattern
    // The URL format is: https://project.supabase.co/storage/v1/object/public/bucket-name/products/filename
    // But we need to construct it properly
    urlMap[baseName] = `https://hvhlqzxytwajmlghjrsr.supabase.co/storage/v1/object/public/product-images/${filename}`;
  });

  console.log(`Built URL map with ${Object.keys(urlMap).length} entries from bucket`);

  // Step 4: Match and migrate products with local paths
  const updates = [];

  for (const product of productsToMigrate) {
    const slugLower = product.slug.toLowerCase();
    const nameLower = (product.name || '').toLowerCase();
    const shortLower = (product.shortName || '').toLowerCase().replace(/\s+/g, '-');
    const localPath = product.image_url;  // e.g., /downloaded_images/filename.jpg
    
    // Extract just the filename from the local path
    const localFilename = localPath.replace(/^\/downloaded_images\//, '');
    const baseName = localFilename.replace(/\.[^/.]+$/, "").toLowerCase();

    let matchedUrl = null;
    let matchStrategy = '';

    // Strategy 1: Exact filename match from the bucket
    if (urlMap[baseName]) {
      matchedUrl = urlMap[baseName];
      matchStrategy = 'bucket exact match';
    }
    // Strategy 2: Slug match
    else if (urlMap[slugLower]) {
      matchedUrl = urlMap[slugLower];
      matchStrategy = 'slug match';
    }
    // Strategy 3: Name word overlap
    else if (product.name) {
      const nameWords = nameLower.split(/\s+/).filter(w => w.length > 2);
      for (const [baseNameKey, url] of Object.entries(urlMap)) {
        const descWords = baseNameKey.split('-');
        const matching = nameWords.filter(w => descWords.includes(w));
        if (matching.length >= 2) {
          matchedUrl = url;
          matchStrategy = `name overlap (${matching.slice(0,3).join(',')})`;
          break;
        }
      }
    }
    // Strategy 4: shortName match
    if (!matchedUrl && product.shortName) {
      if (urlMap[shortLower]) {
        matchedUrl = urlMap[shortLower];
        matchStrategy = 'shortName match';
      }
    }

    if (matchedUrl) {
      updates.push({
        productId: product.id,
        imageUrl: matchedUrl,
        oldValue: product.image_url,
        strategy: matchStrategy,
        productSlug: product.slug,
      });
      console.log(`✓ ${product.slug}: ${matchStrategy}`);
      console.log(`   Old: ${product.image_url}`);
      console.log(`   New: ${matchedUrl}`);
    } else {
      console.log(`✗ No match: ${product.slug} (old: ${product.image_url})`);
    }
  }

  console.log(`\nPrepared ${updates.length} product updates`);

  // Step 5: Batch update product table
  if (updates.length > 0) {
    const BATCH_SIZE = 50;
    for (let i = 0; i < updates.length; i += BATCH_SIZE) {
      const batch = updates.slice(i, i + BATCH_SIZE);
      const updateData = batch.map(u => ({
        id: u.productId,
        image_url: u.imageUrl,
      }));

      const { error: updateError } = await supabase
        .from('products')
        .update(updateData)
        .in('id', batch.map(u => u.productId));

      if (updateError) {
        console.error('Error updating batch:', updateError.message);
      } else {
        console.log(`Updated batch ${Math.min(i + BATCH_SIZE, updates.length)}/${updates.length}`);
      }
    }
  }

  console.log('\nDone! Final verification...');

  // Step 6: Final count
  const { data: finalData, error: finalError } = await supabase
    .from('products')
    .select('id, image_url')
    .limit(100);

  if (finalError) console.error('Final verification error:', finalError.message);
  else {
    let localCount = 0;
    let supaCount = 0;
    let nullCount = 0;

    finalData.forEach(p => {
      if (localPathPattern.test(p.image_url || '')) localCount++;
      else if (p.image_url && p.image_url.startsWith('https://')) supaCount++;
      else nullCount++;
    });

    console.log(`\nFinal state (first 100 products):`);
    console.log(`  Supabase URLs: ${supaCount}`);
    console.log(`  Local paths: ${localCount}`);
    console.log(`  No image (null): ${nullCount}`);
  }
}

main().catch(err => {
  console.error('Fatal error:', err);
});