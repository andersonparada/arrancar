/** CXC-8: el aviso de ISR de la propuesta es el de la fecha escrita, igual que al registrar, y la propuesta se limita. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import { documentoDeVentaDePrueba, RUTA_DOCUMENTOS_DE_VENTA } from './soporte/escenario-de-ventas.js';

const entorno = usarEntornoApi();
const CASTIGOS = `${RUTA}/castigos`;
let e: EscenarioDeCobrosApi;
let cargoId: string;

const ok = <T extends { estado: number; cuerpo: any }>(respuesta: T, estado = 200) => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
};

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'castigofecha');
  const documento = documentoDeVentaDePrueba(e.escenario, { serie: 'CF', numero: '1', fechaEmision: '2025-12-01' });
  const libro = ok(await e.propietario.post(RUTA_DOCUMENTOS_DE_VENTA, documento), 201).documento.id as string;
  const [cargo] = await comoPropietario<{ id: string }>(
    'select id from cuentas_por_cobrar.documentos where documento_id = $1',
    [libro],
  );
  cargoId = cargo!.id;
});

/** Deja como únicas vigencias de la empresa las dadas (`desde` nulo rige desde el principio). */
async function vigencias(...filas: [string | null, string][]) {
  const empresa = [e.escenario.cuenta.empresaId];
  const tabla = 'libro_de_compras.datos_fiscales_de_empresa';
  await comoPropietario(`delete from ${tabla} where empresa_id = $1`, empresa);
  for (const [desde, isr] of filas) {
    await comoPropietario(
      `insert into ${tabla} (empresa_id, regimen_iva, regimen_isr, tipo_de_persona, vigente_desde)
       values ($1, 'general', $2, 'juridica', $3)`,
      [...empresa, isr, desde],
    );
  }
}

const proponer = async (fecha?: string) =>
  ok(await e.propietario.get(`${CASTIGOS}/propuesta?cargoId=${cargoId}&monto=10.00${fecha ? `&fecha=${fecha}` : ''}`));

const castigar = async (fecha: string) =>
  ok(
    await e.propietario.post(CASTIGOS, {
      ...{ cargoId, monto: '10.00', fecha, causa: 'otra' },
      ...{ motivo: 'No contesta', respaldo: 'Cartas' },
    }),
    201,
  );

const AVISO_DE: Record<string, RegExp> = {
  utilidades: /Puede ser deducible del ISR/,
  opcional_simplificado: /No tiene efecto en el ISR en su régimen/,
  sin_datos: /No está registrado el régimen de ISR/,
};

const DESDE_ENERO = '2026-01-01';

describe('el aviso de ISR es el del régimen de la fecha del castigo', () => {
  it.each([
    { caso: 'utilidades y opcional desde enero, 31 de diciembre', antes: 'utilidades', fecha: '2025-12-31' },
    { caso: 'utilidades y opcional desde enero, 1 de enero', antes: 'utilidades', fecha: '2026-01-01' },
    { caso: 'opcional y utilidades desde enero, 31 de diciembre', antes: 'opcional_simplificado', fecha: '2025-12-31' },
    { caso: 'solo utilidades desde enero, 31 de diciembre', antes: null, fecha: '2025-12-31' },
  ])('$caso: la propuesta y el registro coinciden', async ({ antes, fecha }) => {
    const despues = antes === 'utilidades' ? 'opcional_simplificado' : 'utilidades';
    const base: [null, string][] = antes ? [[null, antes]] : [];
    await vigencias(...base, [DESDE_ENERO, despues]);
    const rige = fecha < DESDE_ENERO ? antes : despues;

    const propuesta = await proponer(fecha);
    const castigo = await castigar(fecha);

    expect(propuesta.avisoDeIsr).toMatch(AVISO_DE[rige ?? 'sin_datos']!);
    expect(castigo.avisos).toContain(propuesta.avisoDeIsr);
  });

  it('la fecha no cambia la fecha mínima, sin ella es hoy y una futura se rechaza', async () => {
    await vigencias([null, 'utilidades']);
    const hoy = await proponer();

    expect((await proponer('2025-01-01')).fechaMinima).toBe(hoy.fechaMinima);
    const futura = await e.propietario.get(`${CASTIGOS}/propuesta?cargoId=${cargoId}&fecha=2999-01-01`);
    expect(futura.cuerpo.error).toMatchObject({
      codigo: 'fecha_de_aplicacion_invalida',
      mensaje: 'La fecha del castigo no puede ser futura.',
    });
  });

  it('la solicitud 61 de un usuario en un minuto se rechaza con 429', async () => {
    const otro = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
      ...{ nombres: 'Persona insistente', apellidos: 'Castigos' },
      permisos: ['cuentas-por-cobrar.castigos.crear'],
    });
    const pedir = () => otro.get(`${CASTIGOS}/propuesta?cargoId=${cargoId}`);
    for (let i = 0; i < 60; i += 1) ok(await pedir());

    const ultima = await pedir();

    expect(ultima.estado).toBe(429);
    expect(ultima.cuerpo.error.codigo).toBe('demasiadas_propuestas');
  });
});
