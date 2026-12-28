// Upload downloaded_images to Supabase Storage bucket and update product table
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

const imagesDir = path.join(process.cwd(), 'downloaded_images');
const imageFiles = fs.readdirSync(imagesDir).filter(f => f.endsWith('.jpg') || f.endsWith('.png') || f.endsWith('.jpeg'));

console.log(`Found ${imageFiles.length} images to upload`);

// Configure bucket
const BUCKET_NAME = 'product-images';

async function main() {
  // Step 1: Upload all images to Supabase Storage
  console.log(`\nUploading images to bucket: ${BUCKET_NAME}...`);
  const uploadResults = [];

  for (const imageFile of imageFiles) {
    const filePath = path.join(imagesDir, imageFile);
    const fileContent = fs.readFileSync(filePath);
    const baseName = imageFile.replace(/\.[^/.]+$/, "");
    
    try {
      const { data, error } = await supabase
        .storage
        .from(BUCKET_NAME)
        .upload(`products/${imageFile}`, fileContent, {
          upsert: true,
          contentType: 'image/jpeg',
        });
      
      if (error) {
        uploadResults.push({ file: imageFile, status: 'error', error: error.message });
        console.log(`✗ ${imageFile}: ${error.message.substring(0, 60)}`);
      } else {
        const { data: urlData } = supabase
          .storage
          .from(BUCKET_NAME)
          .getPublicUrl(`products/${imageFile}`);
        
        uploadResults.push({ file: imageFile, status: 'ok', url: urlData.publicUrl });
        console.log(`✓ ${imageFile} → uploaded (${urlData.publicUrl.substring(0, 60)}...)`);
      }
    } catch (e) {
      uploadResults.push({ file: imageFile, status: 'exception', error: e.message });
      console.log(`✗ ${imageFile}: ${e.message.substring(0, 60)}`);
    }
  }

  // Step 2: Build mapping of filename (lowercase, no ext) → public URL
  const urlMap = {};
  uploadResults.forEach(r => {
    if (r.status === 'ok') {
      const baseName = r.file.replace(/\.[^/.]+$/, "").toLowerCase();
      urlMap[baseName] = r.url;
    }
  });

  console.log(`Built URL map with ${Object.keys(urlMap).length} entries`);

  // Step 3: Get products with null image_url
  const { data: nullProducts, error: fetchError } = await supabase
    .from('products')
    .select('id, slug, name, short_name, image_url')
    .is('image_url', null);

  if (fetchError) {
    console.error('Error fetching products:', fetchError.message);
    return;
  }

  console.log(`\nFound ${nullProducts.length} products with null image_url`);

  // Step 4: Match and update products
  const updates = [];

  for (const product of nullProducts) {
    const slugLower = product.slug.toLowerCase();
    const nameLower = (product.name || '').toLowerCase();
    const shortLower = (product.shortName || '').toLowerCase().replace(/\s+/g, '-');
    
    let matchedUrl = null;
    let matchStrategy = '';
    
    // Strategy 1: Exact slug match
    if (urlMap[slugLower]) {
      matchedUrl = urlMap[slugLower];
      matchStrategy = 'exact slug';
    }
    // Strategy 2: Brand prefix match
    else if (product.slug) {
      for (const [baseName, url] of Object.entries(urlMap)) {
        const parts = baseName.split('-');
        if (parts.length >= 2) {
          const potentialBrand = parts[0];
          if (product.slug.toLowerCase().includes(potentialBrand)) {
            matchedUrl = url;
            matchStrategy = `brand prefix: ${potentialBrand}`;
            break;
          }
        }
      }
    }
    // Strategy 3: Name word overlap
    else if (product.name) {
      const nameWords = nameLower.split(/\s+/).filter(w => w.length > 2);
      for (const [baseName, url] of Object.entries(urlMap)) {
        const descWords = baseName.split('-');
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
      });
      console.log(`✓ ${product.slug} → ${matchStrategy}`);
    } else {
      console.log(`✗ No match: ${product.slug}`);
    }
  }

  console.log(`\nPrepared ${updates.length} product updates`);

  // Step 5: Batch update product table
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
    const filledProducts = verifyData.filter(p => p.image_url).slice(0, 8);
    filledProducts.forEach(p => {
      console.log(`  - ${p.slug}: ${p.image_url}`);
    });
  }
  
  // List bucket contents
  console.log('\nBucket contents:');
  const bucketList = await supabase.storage.from(BUCKET_NAME).list('', { limit: 30 });
  console.log('Total items in bucket:', bucketList.length);
  const productItems = bucketList.filter(i => i.name && i.name.startsWith('products/'));
  console.log('Products folder items:', productItems.length);
}

main().then(() => {
  console.log('\nScript completed successfully');
}).catch(err => {
  console.error('Fatal error:', err);
});