import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  crearLocalidadDePrueba,
  cuerpoDeParcela,
  RUTA_DE_PARCELAS,
  tipoDeParcelaDePrueba,
} from './soporte/escenario-de-parcelas.js';
import { fijarFechaDeInicio, rutaDeCarga } from './soporte/escenario-de-saldos-de-activos.js';
import { CONTRASENA_DE_PRUEBA, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_REPORTES as RUTA, nuevoAnimalDeReporte } from './ganaderia-reportes.soporte.js';

/**
 * Las siete funciones `security definer` de los reportes (`hato_en_fecha`, `movimientos_del_hato`, `ganado_ajeno`,
 * `cabezas_sin_peso_al_alta`, `hato_por_potrero_en_fecha`, `historia_reproductiva` y `animales_del_corte`) se saltan la RLS y
 * solo filtran por `app.empresa_id`: aquí una empresa con un solo animal limpio no ve nada de otra empresa de su misma cuenta
 * ni de otra cuenta, que tienen ganado de tercero, en sociedad, partos y un novillo sin marcar.
 */
const entorno = usarEntornoApi();
let propia: CuentaDePrueba;
let hermana: CuentaDePrueba;
let deOtraCuenta: CuentaDePrueba;

const desde = '2026-01-01';
const hasta = '2026-06-30';

/** Una finca con su potrero y, si es la «llena», ganado propio, de tercero, en sociedad, con parto y un novillo sin marcar. */
async function poblar(cuenta: CuentaDePrueba, prefijo: string, llena: boolean): Promise<void> {
  const finca = await crearLocalidadDePrueba(cuenta.propietario, `${prefijo}-1`);
  const tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
  const potrero = await cuenta.propietario.post(RUTA_DE_PARCELAS, cuerpoDeParcela({ localidadId: finca, tipoId }));
  expect(potrero.estado).toBe(201);
  const parcelaId = potrero.cuerpo.id as string;
  const nuevo = (cambios: Record<string, unknown> = {}) =>
    nuevoAnimalDeReporte(cuenta, finca, { parcelaId, ...cambios });
  await nuevo();
  if (!llena) return;
  const conParto = await nuevo();
  await nuevo({ propiedad: 'de_tercero', propietario: `Ajeno ${prefijo}`, fechaDeAlta: '2026-03-01' });
  await nuevo({ propiedad: 'en_sociedad', propietario: 'Socio', porcentajePropio: '50' });
  await nuevo({ sexo: 'macho', categoria: 'novillo', fechaDeNacimiento: '2025-01-01' });
  const parto = await cuenta.propietario.post('/api/ganaderia/partos', {
    ...{ madreId: conParto, fecha: '2026-03-01', tipo: 'normal' },
    crias: [{ sexo: 'hembra', arete: `CRIA-${prefijo}` }],
  });
  expect(parto.estado).toBe(201);
}

async function empresaHermana(cuenta: CuentaDePrueba): Promise<CuentaDePrueba> {
  const nueva = await cuenta.propietario.post('/api/empresas', { nombre: 'Hermana de reportes' });
  expect(nueva.estado).toBe(201);
  const cliente = entorno.nuevoCliente();
  await cliente.iniciarSesion(cuenta.usuario, CONTRASENA_DE_PRUEBA);
  await cliente.get('/api/sesion');
  expect((await cliente.put('/api/sesion/empresa-activa', { empresaId: nueva.cuerpo.id })).estado).toBe(200);
  return { ...cuenta, empresaId: nueva.cuerpo.id as string, propietario: cliente };
}

const consultar = async (cuenta: CuentaDePrueba, ruta: string, filtro: string) => {
  const respuesta = await cuenta.propietario.get(`${RUTA}/${ruta}?${filtro}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
};

interface RevisionDeGanaderia {
  nombreDelModulo: string;
  cifras: { valor: string }[];
  hallazgos: { codigo: string; mensaje: string }[];
}

/** La revisión que Ganadería da al cerrar la carga inicial de la empresa (el cuerpo trae la de cada módulo). */
async function revisionDe(cuenta: CuentaDePrueba): Promise<RevisionDeGanaderia> {
  const { cuerpo } = await cuenta.propietario.get(rutaDeCarga(cuenta, 'revision-de-cierre'));
  const modulos = (cuerpo.modulos ?? cuerpo) as RevisionDeGanaderia[];
  return modulos.find((m) => m.nombreDelModulo === 'Ganadería')!;
}

const cabezasEnPotreros = (carga: { fincas: { potreros: { cabezas: number }[] }[] }): number =>
  carga.fincas.flatMap((f) => f.potreros).reduce((suma, p) => suma + p.cabezas, 0);

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  propia = await darDeAltaCuenta(entorno, { nombre: 'AisReportes', usuario: 'propietarioaisreportes', modulos });
  deOtraCuenta = await darDeAltaCuenta(entorno, {
    nombre: 'AisReportesB',
    usuario: 'propietarioaisreportesb',
    modulos,
  });
  hermana = await empresaHermana(propia);
  await poblar(propia, 'AR-A', false);
  await poblar(hermana, 'AR-H', true);
  await poblar(deOtraCuenta, 'AR-O', true);
  for (const cuenta of [propia, hermana]) {
    expect((await fijarFechaDeInicio(cuenta, '2026-07-01')).estado).toBe(200);
  }
});

describe.each([
  ['otra empresa de la misma cuenta', () => hermana],
  ['otra cuenta', () => deOtraCuenta],
])('una empresa sola con un animal no ve nada de %s', (_nombre, ajena) => {
  it('la ajena sí tiene sus datos (control de la prueba)', async () => {
    const existencias = await consultar(ajena(), 'existencias', `fecha=${hasta}`);

    expect(existencias.totales).toEqual({ propias: 4, enSociedad: 1, enFincaAjena: 0, ajenoEnLaFinca: 1 });
  });

  it('movimiento del hato y existencias cuentan solo su vaca', async () => {
    const movimiento = await consultar(propia, 'movimiento-del-hato', `desde=${desde}&hasta=${hasta}`);
    const existencias = await consultar(propia, 'existencias', `fecha=${hasta}`);

    expect(movimiento.grupos.map((g: { propiedad: string }) => g.propiedad)).toEqual(['propio']);
    expect(movimiento.grupos[0].total).toMatchObject({ inicial: 0, final: 1, cuadra: true });
    expect(existencias.totales).toEqual({ propias: 1, enSociedad: 0, enFincaAjena: 0, ajenoEnLaFinca: 0 });
  });

  it('la carga animal, el ganado ajeno y los indicadores no traen nada de la ajena', async () => {
    const carga = await consultar(propia, 'carga-animal', `fecha=${hasta}`);
    const ajeno = await consultar(propia, 'ganado-ajeno', `desde=${desde}&hasta=${hasta}`);
    const indicadores = await consultar(propia, 'indicadores-reproductivos', `desde=${desde}&hasta=${hasta}`);

    expect(cabezasEnPotreros(carga)).toBe(1);
    expect(ajeno.filas).toEqual([]);
    expect(ajeno.totalDeCabezasDia).toBe(0);
    expect(indicadores.porEspecie).toHaveLength(1);
    expect(indicadores.porEspecie[0]).toMatchObject({ vientres: 1, partosConCriaViva: 0, abortos: 0 });
  });

  it('la cifra y los avisos de la revisión del cierre son solo de su empresa', async () => {
    const revision = await revisionDe(propia);

    expect(revision.cifras[0]?.valor).toBe('1');
    expect(revision.hallazgos.map((h) => h.codigo)).toEqual(['animales_sin_peso_al_alta']);
    expect(revision.hallazgos[0]?.mensaje).toContain('1 animal del hato no tiene');
  });
});

describe('la empresa hermana tiene su propia revisión', () => {
  it('cuenta sus cabezas y avisa de su novillo sin marcar, sin mezclar las de la primera', async () => {
    const revision = await revisionDe(hermana);

    expect(revision.cifras.map((c) => c.valor)).toEqual(['5', '1', '1']);
    expect(revision.hallazgos.map((h) => h.codigo)).toContain('novillo_sin_marcar_castrado');
  });
});
