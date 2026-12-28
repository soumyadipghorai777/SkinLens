"""Test research_pipeline module."""
import research_pipeline
print('Import successful')

# Test ResearchResult
r = research_pipeline.ResearchResult(slug='test', name='Test Product')
print('ResearchResult created:')
print('  slug:', r.slug)
print('  name:', r.name)
print('  success:', r.success)
print('  errors:', r.errors)
print('  warnings:', r.warnings)

# Test validation
results = research_pipeline.validate_all_csvs()
print()
print('Validation results:')
for k, v in results.items():
    print(f'  {k}: valid={v["is_valid"]}, errors={len(v["errors"])}')

# Test generate_validation_report
report = research_pipeline.generate_validation_report(results)
print(f'\nValidation report length: {len(report)} chars')
print(report[:200])
" > test_output.txt