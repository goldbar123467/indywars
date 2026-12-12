# Runtime and build

Static Vite app. No server. Node tools process cached OpenStreetMap extracts offline. Blender reads a projected map and generates meshes in meters. The optimization step publishes a manifest last. Commit it with every referenced file. Restore them together on rollback.

World coordinates use (0,0,0) at 39.7684 N, 86.1581 W. East is X, north is negative Z. Blender uses Z up with north on Y. Districts currently retain local scale. Future remote districts keep their internal scale and translate along radial corridors, shortening only connecting roads. No streaming or workers in the M0 slice.
