import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { RegistroModulos } from '../../modulos-sistema/registro-modulos.js';
import { ArchivoDeInstalacion } from './archivo-de-instalacion.js';

const CLAVE_VIGENTE = 'planilla.finiquito.divisor_anual';
const CLAVE_RETIRADA = 'planilla.finiquito.vacaciones_con_minimo_de_dias';

const registro = {
  definicionConfiguracion: (clave: string) => {
    if (clave.startsWith('bancos.')) return { niveles: ['empresa'], esquema: z.boolean() };
    return clave === CLAVE_VIGENTE ? { niveles: ['instalacion'], esquema: z.number() } : undefined;
  },
} as unknown as RegistroModulos;

describe('ArchivoDeInstalacion', () => {
  const carpetas: string[] = [];
  afterEach(() => {
    for (const carpeta of carpetas.splice(0)) rmSync(carpeta, { recursive: true, force: true });
  });

  function archivoCon(contenido: object): string {
    const carpeta = mkdtempSync(join(tmpdir(), 'instalacion-'));
    carpetas.push(carpeta);
    const ruta = join(carpeta, 'config.json');
    writeFileSync(ruta, JSON.stringify(contenido));
    return ruta;
  }

  it('ignora sin fallar una clave que se borró del sistema y conserva las demás', () => {
    const archivo = new ArchivoDeInstalacion();
    archivo.cargar(archivoCon({ [CLAVE_RETIRADA]: true, [CLAVE_VIGENTE]: 360 }), registro);
    expect(archivo.valor(CLAVE_RETIRADA)).toBeUndefined();
    expect(archivo.valor(CLAVE_VIGENTE)).toBe(360);
  });

  it('nombra todas las claves que ya no se fijan en el archivo', () => {
    const archivo = new ArchivoDeInstalacion();
    const contenido = { 'bancos.aprobaciones.cheques': true, 'bancos.anulaciones.misma_fecha': false };
    expect(() => archivo.cargar(archivoCon(contenido), registro)).toThrow(
      /quite del archivo "bancos.aprobaciones.cheques", "bancos.anulaciones.misma_fecha"/,
    );
  });

  it('sigue rechazando una clave que nunca existió', () => {
    const archivo = new ArchivoDeInstalacion();
    expect(() => archivo.cargar(archivoCon({ 'planilla.no.existe': 1 }), registro)).toThrow(/no existe/);
  });
});
