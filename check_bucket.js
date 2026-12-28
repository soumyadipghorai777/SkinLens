// Check Supabase storage bucket setup
const fs = require('fs');
const envContent = fs.readFileSync('.env.local', 'utf8');
const envVars = {};
envContent.split('\n').forEach(line => {
  const eqIdx = line.indexOf('=');
  if (eqIdx > 0) envVars[line.substring(0, eqIdx).trim()] = line.substring(eqIdx + 1).trim();
});

const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(envVars.NEXT_PUBLIC_SUPABASE_URL, envVars.SUPABASE_SERVICE_ROLE_KEY);

// List buckets
async function listBuckets() {
  try {
    // The supabase-js SDK doesn't have a direct list_buckets method in the client API
    // We'll try the admin API approach or just check if a bucket exists by trying to use it
    console.log('Supabase URL:', envVars.NEXT_PUBLIC_SUPABASE_URL);
    console.log('Service key present:', !!envVars.SUPABASE_SERVICE_ROLE_KEY);
    
    // Try to check if we can access a bucket called 'product-images' or similar
    // List objects in a bucket
    const { data, error } = await supabase
      .storage
      .from('product-images')  // Try common bucket name
      .list('', { limit: 5 });
    
    if (error) {
      console.log('Bucket "product-images" error (may not exist):', error.message.substring(0, 100));
    } else {
      console.log('Bucket "product-images" exists, first 5 items:', data);
    }
  } catch (e) {
    console.error('Error:', e.message);
  }
}

listBuckets();
