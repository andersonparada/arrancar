import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * §24.10-S2: toda clase que entra a Ventas y cobros por la capa de aplicación declara su requisito de función (o una
 * exención con su razón) extendiendo `CasoDeUsoConFuncion`, que la unidad de trabajo ejecuta primero. La prueba recorre
 * lo que puede escribir:
 *
 * - los casos de uso (`casos-uso`);
 * - los manejadores del mediador (`manejadores`: `recibir_documento`, `bancos.movimiento_por_cambiar`, las órdenes de L1…);
 * - los suscriptores del bus de eventos (`suscriptores`);
 * - las importaciones de `rutasDeIntercambio` (`importaciones`: saldos iniciales);
 * - los trabajos programados (`trabajos`).
 *
 * Una clase de apoyo que no es de ninguno de esos grupos va fuera de esas carpetas (por ejemplo, en `funciones/`).
 */
const CARPETAS = ['casos-uso', 'manejadores', 'suscriptores', 'importaciones', 'trabajos'];
const AQUI = dirname(fileURLToPath(import.meta.url));

function archivosDe(carpeta: string): string[] {
  let entradas: string[];
  try {
    entradas = readdirSync(carpeta);
  } catch {
    return [];
  }
  return entradas.flatMap((nombre) => {
    const ruta = join(carpeta, nombre);
    if (statSync(ruta).isDirectory()) return archivosDe(ruta);
    const esPrueba = /\.(prueba|soporte)\.ts$/.test(nombre);
    return nombre.endsWith('.ts') && !esPrueba ? [ruta] : [];
  });
}

function clasesSinDeclarar(archivo: string): string[] {
  const texto = readFileSync(archivo, 'utf8');
  const clases = [...texto.matchAll(/export (?:abstract )?class (\w+)([^{]*)\{/g)];
  return clases
    .filter(([, , cabecera]) => !/extends CasoDeUsoConFuncion</.test(cabecera ?? ''))
    .map(([, nombre]) => `${archivo}: ${nombre}`);
}

describe('declaración de la función en cada caso de uso (§24.10-S2)', () => {
  const archivos = CARPETAS.flatMap((carpeta) => archivosDe(join(AQUI, carpeta)));

  it('hay al menos un caso de uso que revisar', () => {
    expect(archivos.length).toBeGreaterThan(0);
  });

  it('ninguna clase de aplicación deja de declarar su función o su exención', () => {
    const sinDeclarar = archivos.flatMap(clasesSinDeclarar);

    expect(sinDeclarar).toEqual([]);
  });

  it('cada clase declara su requisito con requiere, segunLaOperacion o exento, nunca vacío', () => {
    const sinRequisito = archivos.filter(
      (archivo) =>
        !/requisito\s*=\s*(?:bajandoElDinero\(\s*)?(requiere|exento|segunLaOperacion)\(/.test(
          readFileSync(archivo, 'utf8'),
        ),
    );

    expect(sinRequisito).toEqual([]);
  });
});
