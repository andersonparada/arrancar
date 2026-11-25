import { beforeAll, describe, expect, it } from 'vitest';
import { filasDeExcel, importarExcel, libroConFilas } from './soporte/apertura-por-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { crearLocalidadDePrueba, tipoDeParcelaDePrueba } from './soporte/escenario-de-parcelas.js';
import {
  RUTA_DE_CONTRATOS as RUTA,
  crearParcelaDePrueba,
  crearTerceroDePrueba,
} from './soporte/escenario-de-contratos.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;

const fila = (codigo: string, extra: Record<string, unknown> = {}) => ({
  Localidad: 'Finca CTX-1',
  Clase: 'Arrendamiento',
  Lado: 'Recibido (la empresa usa la tierra)',
  'Contraparte (NIT o nombre)': 'Arrendador del Excel',
  'Parcelas (códigos separados con «;»)': codigo,
  Inicio: '01/01/2026',
  'Fin (último día)': '31/12/2026',
  'Forma de renta': 'Dinero',
  Periodicidad: 'Mensual',
  'Monto por período': 1200.5,
  Moneda: 'GTQ',
  'IUSI a cargo de': 'Arrendador',
  ...extra,
});

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Excel de contratos',
    usuario: 'propietarioexcelcontratos',
    modulos: ['terceros', 'parcelas'],
  });
  const localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'CTX-1');
  const tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
  for (const codigo of ['CX-1', 'CX-2', 'CX-3']) {
    await crearParcelaDePrueba(cuenta.propietario, { localidadId, tipoId }, codigo);
  }
  await crearTerceroDePrueba(cuenta.propietario, 'Arrendador del Excel');
});

describe('Excel de contratos de tenencia', () => {
  it('importa con la contraparte por nombre y varias parcelas; el ensayo no guarda', async () => {
    const libro = await libroConFilas(cuenta.propietario, RUTA, [
      fila('CX-1'),
      fila('CX-2; cx-3', {
        Clase: 'Comodato',
        'Forma de renta': null,
        Periodicidad: null,
        'Monto por período': null,
        Moneda: null,
      }),
    ]);

    const ensayo = await importarExcel(cuenta.propietario, RUTA, { contenido: libro, ensayo: true });
    const antes = (await cuenta.propietario.get(RUTA)).cuerpo as unknown[];
    const real = await importarExcel(cuenta.propietario, RUTA, { contenido: libro, ensayo: false });
    const guardados = (await cuenta.propietario.get(RUTA)).cuerpo as Array<Record<string, any>>;

    expect(ensayo.cuerpo, JSON.stringify(ensayo.cuerpo)).toMatchObject({ guardado: false });
    expect(antes).toEqual([]);
    expect(real.cuerpo).toMatchObject({ guardado: true });
    expect(guardados).toHaveLength(2);
    const comodato = guardados.find(({ clase }) => clase === 'comodato')!;
    expect(comodato.parcelas.map(({ codigo }: { codigo: string }) => codigo)).toEqual(['CX-2', 'CX-3']);
    expect(guardados.find(({ clase }) => clase === 'arrendamiento')).toMatchObject({
      contraparte: 'Arrendador del Excel',
      montoPorPeriodo: '1200.50',
    });
  });

  it('una contraparte o una parcela que no existen se informan por fila y nada se guarda', async () => {
    const antes = (await cuenta.propietario.get(RUTA)).cuerpo as unknown[];
    const libro = await libroConFilas(cuenta.propietario, RUTA, [
      fila('CX-1', { 'Contraparte (NIT o nombre)': 'Nadie' }),
      fila('NOEXISTE'),
    ]);

    const real = await importarExcel(cuenta.propietario, RUTA, { contenido: libro, ensayo: false });
    const despues = (await cuenta.propietario.get(RUTA)).cuerpo as unknown[];

    expect(real.cuerpo).toMatchObject({ guardado: false });
    expect(JSON.stringify(real.cuerpo)).toContain('Nadie');
    expect(JSON.stringify(real.cuerpo)).toContain('NOEXISTE');
    expect(despues).toHaveLength(antes.length);
  });

  it('exporta lo registrado, con los códigos de las parcelas', async () => {
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);

    const filas = await filasDeExcel(exportado.cuerpo as Buffer);

    expect(filas.length).toBeGreaterThan(1);
    expect(JSON.stringify(filas)).toContain('CX-2; CX-3');
  });
});
