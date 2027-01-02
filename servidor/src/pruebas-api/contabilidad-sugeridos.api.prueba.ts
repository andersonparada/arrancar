/**
 * Los Excel de `docs/plantillas/` se importan de verdad en una empresa nueva: con ellos no queda ninguna cuenta en
 * «Hacen falta», con y sin Cultivos, y la apertura se arma.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { importarExcel } from './soporte/apertura-por-api.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  aperturasDeModulos,
  cargarSaldosIniciales,
  empresaConModulosDeApertura,
  iniciarContabilidadDeApertura,
  lineasDe,
  RUTA_DE_PARTIDAS,
  type EmpresaDeApertura,
} from './soporte/escenario-de-apertura-api.js';
import { MODULOS_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';

const entorno = usarEntornoApi();
const BASICOS = [...MODULOS_DE_HECHOS, 'libro-de-ventas', 'cuentas-por-cobrar', 'planilla', 'inventarios'];
const DE_CULTIVOS = ['parcelas', 'cultivos'];
const OTROS = ['caja-chica', 'cuentas-por-liquidar', 'activos-fijos', 'multimoneda'];

interface Rol {
  rol: string;
  haceFalta: boolean;
  opcional: boolean;
  segunOperacion: boolean;
  admiteLlave: boolean;
  enlaces: Array<{ llave: string | null; cuentaCodigo: string }>;
}

async function importar(propietario: ClienteApi, recurso: string, archivo: string): Promise<void> {
  const contenido = await readFile(join(process.cwd(), '../docs/plantillas', archivo));
  const ruta = `/api/contabilidad/${recurso}`;
  const respuesta = await importarExcel(propietario, ruta, { contenido, ensayo: false });
  expect(respuesta.cuerpo, archivo).toMatchObject({ guardado: true, errores: [] });
}

/** Sin cuenta general, cada registro que ofrece el módulo (una cuenta del banco, un tipo de inventario) con la suya. */
async function estaCubierto(propietario: ClienteApi, rol: Rol): Promise<boolean> {
  if (!rol.admiteLlave) return rol.enlaces.length > 0;
  if (rol.enlaces.some(({ llave }) => llave === null)) return true;
  const llaves = (await propietario.get(`/api/contabilidad/enlaces/llaves/${rol.rol}`)).cuerpo as Array<{
    llave: string;
    activo: boolean;
  }>;
  const enlazadas = new Set(rol.enlaces.map(({ llave }) => llave));
  return rol.enlaces.length > 0 && llaves.every(({ llave, activo }) => !activo || enlazadas.has(llave));
}

/** Lo que la pantalla pondría bajo «Hacen falta». */
async function hacenFalta(propietario: ClienteApi): Promise<string[]> {
  const roles = (await propietario.get('/api/contabilidad/enlaces')).cuerpo as Rol[];
  const marcados = roles.filter((rol) => rol.haceFalta);
  expect(marcados.length).toBeGreaterThan(0);
  const cubiertos = await Promise.all(marcados.map((rol) => estaCubierto(propietario, rol)));
  return marcados.filter((_, i) => !cubiertos[i]).map((rol) => rol.rol);
}

async function empresaNueva(usuario: string, modulos: string[]): Promise<EmpresaDeApertura> {
  const empresa = await empresaConModulosDeApertura(entorno, usuario, modulos);
  expect((await iniciarContabilidadDeApertura(empresa)).estado).toBe(200);
  await importar(empresa.propietario, 'cuentas', 'contabilidad-nomenclatura-finca.xlsx');
  return empresa;
}

describe('una finca con Cultivos y los demás módulos', () => {
  let finca: EmpresaDeApertura;

  beforeAll(async () => {
    finca = await empresaNueva('sugeridosconcultivos', [...BASICOS, ...DE_CULTIVOS, ...OTROS]);
    await importar(finca.propietario, 'enlaces', 'contabilidad-enlaces-finca.xlsx');
    await importar(finca.propietario, 'enlaces', 'contabilidad-enlaces-finca-otros-modulos.xlsx');
  });

  it('trae las cuentas de ganado y de renta de tierra', async () => {
    const cuentas = (await finca.propietario.get('/api/contabilidad/cuentas')).cuerpo as Array<{ codigo: string }>;
    const codigos = cuentas.map(({ codigo }) => codigo);

    expect(codigos).toEqual(expect.arrayContaining(['1.1.29', '1.2.11', '4.1.02', '4.2.08', '5.2.06', '5.4']));
    expect(codigos).toEqual(expect.arrayContaining(['5.4.01', '5.4.02', '5.4.03', '5.4.04', '5.4.05']));
  });

  it('no queda ninguna cuenta en «Hacen falta»', async () => {
    expect(await hacenFalta(finca.propietario)).toEqual([]);
  });

  it('arma la apertura con las cuentas sugeridas y la puente queda en cero al pasarla a capital', async () => {
    await cargarSaldosIniciales(finca);
    const cierre = await finca.propietario.post(`/api/empresas/${finca.empresaId}/carga-inicial/cerrar`, {
      motivo: 'Ensayo de los archivos sugeridos',
    });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);

    const partidas = await aperturasDeModulos(finca);
    const lineas = (await Promise.all(partidas.map(({ id }) => lineasDe(finca, id)))).flat();
    const saldoDe = (codigo: string) =>
      lineas
        .filter(([cuenta]) => cuenta === codigo)
        .reduce((s, [, debe, haber]) => s + Number(debe) - Number(haber), 0);

    expect([saldoDe('1.1.02'), saldoDe('2.1.01'), saldoDe('2.1.12'), saldoDe('3.1.06')]).toEqual([
      1500, -700, -50, -750,
    ]);
    const cuentas = (await finca.propietario.get('/api/contabilidad/cuentas')).cuerpo as Array<{
      id: string;
      codigo: string;
    }>;
    const id = (codigo: string) => cuentas.find((cuenta) => cuenta.codigo === codigo)!.id;
    const delContador = await finca.propietario.post(RUTA_DE_PARTIDAS, {
      tipo: 'apertura',
      fecha: '2026-01-01',
      glosa: 'La puente pasa a capital',
      lineas: [
        { cuentaId: id('3.1.06'), debe: '750.00', haber: '0' },
        { cuentaId: id('3.1.01'), debe: '0', haber: '750.00' },
      ],
    });
    expect(delContador.estado, JSON.stringify(delContador.cuerpo)).toBe(201);
  });
});

describe('una empresa sin Cultivos ni los otros módulos', () => {
  it('con su archivo de enlaces tampoco queda ninguna cuenta en «Hacen falta»', async () => {
    const { propietario } = await empresaNueva('sugeridossincultivos', BASICOS);

    const propuestas = async () => (await propietario.get('/api/contabilidad/enlaces/propuestas')).cuerpo;
    expect(await propuestas()).toEqual([
      expect.objectContaining({ llaveNombre: 'Anticipo a proveedores', cuentaCodigo: '1.1.19' }),
      expect.objectContaining({ llaveNombre: 'Aporte de socios', cuentaCodigo: '3.1.02' }),
      expect.objectContaining({ llaveNombre: 'Comisiones bancarias', cuentaCodigo: '5.1.15' }),
      expect.objectContaining({ llaveNombre: 'Intereses ganados', cuentaCodigo: '4.2.02' }),
      expect.objectContaining({ llaveNombre: 'Pago a proveedores', cuentaCodigo: '1.1.19' }),
      expect.objectContaining({ llaveNombre: 'Pago de préstamo', cuentaCodigo: '2.1.20' }),
      expect.objectContaining({ llaveNombre: 'Préstamo recibido', cuentaCodigo: '2.1.20' }),
      expect.objectContaining({ llaveNombre: 'Retiro de socios', cuentaCodigo: '3.1.04' }),
    ]);

    await importar(propietario, 'enlaces', 'contabilidad-enlaces-finca-sin-cultivos.xlsx');

    expect(await hacenFalta(propietario)).toEqual([]);
    expect(await propuestas()).toEqual([]);
  });
});

describe('una empresa sin Planilla ni Cultivos, que hace productos con recetas', () => {
  it('importa enteros sus archivos y no queda ninguna cuenta en «Hacen falta»', async () => {
    const sinPlanilla = BASICOS.filter((modulo) => modulo !== 'planilla');
    const { propietario } = await empresaNueva('sugeridossinplanilla', [...sinPlanilla, ...OTROS, 'produccion']);

    await importar(propietario, 'enlaces', 'contabilidad-enlaces-finca-sin-cultivos.xlsx');
    await importar(propietario, 'enlaces', 'contabilidad-enlaces-finca-otros-modulos.xlsx');
    await importar(propietario, 'enlaces', 'contabilidad-enlaces-finca-produccion.xlsx');

    expect(await hacenFalta(propietario)).toEqual([]);
  });
});
