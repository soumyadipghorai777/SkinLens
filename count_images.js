// Count products with different image_url types
const fs = require('fs');
const envContent = fs.readFileSync('.env.local', 'utf8');
const envVars = {};
envContent.split('\n').forEach(line => {
  const eqIdx = line.indexOf('=');
  if (eqIdx > 0) envVars[line.substring(0, eqIdx).trim()] = line.substring(eqIdx + 1).trim();
});

const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(envVars.NEXT_PUBLIC_SUPABASE_URL, envVars.SUPABASE_SERVICE_ROLE_KEY);

const pageSize = 50;
let offset = 0;
let totalCount = 0;
let localCount = 0, supaCount = 0, nullCount = 0;

async function countPage() {
  const { data, error, count } = await supabase
    .from('products')
    .select('image_url', { count: 'exact' })
    .range(offset, offset + pageSize - 1);
  
  if (error) { console.error('Error:', error.message); return; }
  
  if (data && data.length > 0) {
    totalCount += data.length;
    data.forEach(p => {
      if (p.image_url && p.image_url.startsWith('/downloaded_images/')) localCount++;
      else if (p.image_url && p.image_url.startsWith('https://')) supaCount++;
      else nullCount++;
    });
  }
  
  console.log(`Page ${Math.floor(offset/pageSize) + 1}: local=${localCount}, supa=${supaCount}, null=${nullCount}, in-page-total=${data.length}, running-total=${totalCount}`);
  
  offset += pageSize;
  if (offset < (count || totalCount + pageSize)) {
    await countPage();
  } else {
    console.log('\n=== FINAL TOTALS ===');
    console.log('Total products processed:', totalCount);
    console.log('Local paths (/downloaded_images/):', localCount);
    console.log('Supabase URLs (https://):', supaCount);
    console.log('No image (null):', nullCount);
  }
}

countPage();