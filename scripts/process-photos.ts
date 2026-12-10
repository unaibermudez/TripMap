import { mkdir, readdir } from 'node:fs/promises';
import { dirname, extname, join, parse, relative, sep } from 'node:path';
import sharp from 'sharp';

const SOURCE_DIR = 'photos-src';
const OUTPUT_DIR = 'public/photos';

/** Lado más largo tras el redimensionado; el otro se ajusta manteniendo proporción. */
const MAX_DIMENSION = 1600;
const WEBP_QUALITY = 82;

const SUPPORTED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.tiff', '.avif', '.webp']);

interface ProcessedPhoto {
  file: string;
  src: string;
  width: number;
  height: number;
}

/** Rutas relativas a `photos-src/`, subcarpetas incluidas (una por viaje). */
async function listSourceFiles(): Promise<string[]> {
  const entries = await readdir(SOURCE_DIR, { withFileTypes: true, recursive: true }).catch(
    () => {
      throw new Error(
        `No existe "${SOURCE_DIR}/". Crea la carpeta y pon ahí las fotos originales antes de ejecutar el script.`,
      );
    },
  );

  return entries
    .filter(
      (entry) => entry.isFile() && SUPPORTED_EXTENSIONS.has(extname(entry.name).toLowerCase()),
    )
    .map((entry) => relative(SOURCE_DIR, join(entry.parentPath, entry.name)))
    .sort();
}

/**
 * Redimensiona al máximo definido (sin recortar ni ampliar fotos ya pequeñas),
 * corrige la orientación EXIF y convierte a webp. La ruta se conserva tal cual
 * la deja el autor en `photos-src/` (`islandia/kerid-1.jpg` acaba en
 * `public/photos/islandia/kerid-1.webp`), así que el nombre ya debe seguir la
 * convención `<id-de-parada>-<descripción>` antes de procesarlo.
 */
async function processPhoto(file: string): Promise<ProcessedPhoto> {
  const { dir, name } = parse(file);
  const outputFile = join(dir, `${name}.webp`);
  const inputPath = join(SOURCE_DIR, file);
  const outputPath = join(OUTPUT_DIR, outputFile);

  await mkdir(dirname(outputPath), { recursive: true });
  const info = await sharp(inputPath)
    .rotate()
    .resize({
      width: MAX_DIMENSION,
      height: MAX_DIMENSION,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp({ quality: WEBP_QUALITY })
    .toFile(outputPath);

  // En Windows `join` devuelve barras invertidas; el `src` de los datos es una URL.
  const src = `/photos/${outputFile.split(sep).join('/')}`;
  return { file, src, width: info.width, height: info.height };
}

async function main(): Promise<void> {
  const files = await listSourceFiles();
  if (files.length === 0) {
    console.log(`No hay fotos en "${SOURCE_DIR}/".`);
    return;
  }

  const results: ProcessedPhoto[] = [];
  for (const file of files) {
    try {
      const result = await processPhoto(file);
      results.push(result);
      console.log(`✓ ${file} → ${result.src} (${result.width}×${result.height})`);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`"${file}": ${reason}`);
    }
  }

  console.log('\nPega cada línea en el `photos` de la parada correspondiente:\n');
  for (const { src, width, height } of results) {
    console.log(`{ src: '${src}', width: ${width}, height: ${height} },`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
