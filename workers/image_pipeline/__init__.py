"""SkinLens product image pipeline.

A small, dependency-light worker that turns a product row into a published pack
image:

    product row -> discover candidate images -> check provenance / rights
                -> validate the image matches the product -> optimise
                -> upload to Supabase Storage (or public/products/)
                -> update products.image_url -> the site renders it

Run it with ``python -m workers.image_pipeline.cli``. See
``docs/image-pipeline.md`` for the full setup.
"""

__version__ = "1.0.0"
