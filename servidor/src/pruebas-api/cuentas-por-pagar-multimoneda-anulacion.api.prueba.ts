/**
 * U-3: un documento en dólares anulado con saldo pendiente liquida ese saldo al valor original (clase `anulacion`) el día de
 * la anulación, y el diferencial acumulado de los meses anteriores se deshace en una línea `reversion_por_anulacion`. Se
 * prueba contra la base: la consulta del saldo al corte anterior al rango, el día de `anulado_en` y el estado anulado.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { TipoDeCambio } from '../modulos/core/compartido/dominio/tipo-de-cambio.js';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import '../modulos/core/contratos/multimoneda.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { calcularDiferencial } from '../modulos/multimoneda/dominio/calcular-diferencial.js';
import { PagosEnDolares } from './soporte/cuentas-por-pagar-en-dolares.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, haceDias, HOY } from './soporte/escenario-de-documentos.js';

const RUTA = '/api/cuentas-por-pagar';
const entorno = usarEntornoApi();
/** El documento nace hace tres días: este rango lo trae del mes anterior, y MES lo ve nacer. */
const DESPUES_DE_NACER = { desde: haceDias(2), hasta: HOY };
const MES_DEL_NACIMIENTO = { desde: haceDias(5), hasta: HOY };
let d: PagosEnDolares;
let operador: Operador;

beforeAll(async () => {
  d = await PagosEnDolares.preparar(entorno, 'cxpmmanulacion');
  const { cuentaId, empresaId } = d.e.mundo.escenario.cuenta;
  const [fila] = await consultar<{ usuario_id: string }>(
    'select usuario_id from core.empresa_usuarios where empresa_id = $1 order by creado_en limit 1',
    [empresaId],
  );
  operador = { usuarioId: fila!.usuario_id, cuentaId, empresaId, esSuperacceso: false };
});

afterAll(() => PagosEnDolares.limpiar());

const partidasEn = async (rango: { desde: string; hasta: string }) => {
  const respuestas = await dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
    mediador.preguntarATodos(operador, 'multimoneda.partidas_en_moneda_extranjera', rango),
  );
  return respuestas
    .filter(({ modulo }) => modulo === 'cuentas-por-pagar')
    .flatMap(({ respuesta }) => ('partidas' in respuesta ? respuesta.partidas : []));
};

/** Anula la contraseña que tiene al cargo (lo suelta) y luego el documento. */
const anular = async (cargo: string, contrasena: string) => {
  const propietario = d.e.propietario();
  const suelta = await propietario.post(`${RUTA}/contrasenas/${contrasena}/anular`, { motivo: 'Se perdió el papel' });
  expect(suelta.estado, JSON.stringify(suelta.cuerpo)).toBe(200);
  const anulado = await propietario.post(`${RUTA}/documentos/${cargo}/anular`, {
    causa: 'error_de_captura',
    motivo: 'Se registró por error',
  });
  expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
};

describe('documento en dólares anulado con saldo pendiente', () => {
  it('liquida el saldo pendiente el día de la anulación al valor original proporcional', async () => {
    const { cargo, contrasena } = await d.proveedorConCargo();
    await anular(cargo, contrasena);

    const partida = (await partidasEn(DESPUES_DE_NACER)).find(({ registroId }) => registroId === cargo)!;

    expect(partida).toMatchObject({ saldoAlInicioCentavos: 110200, saldoAlFinalCentavos: 0 });
    expect(partida.liquidaciones).toEqual([
      { fecha: HOY, montoCentavos: 110200, enQuetzalesCentavos: 826500, clase: 'anulacion' },
    ]);
  });

  it('el diferencial deshace lo acumulado con una línea de reversión por anulación', async () => {
    const { cargo, contrasena } = await d.proveedorConCargo();
    await anular(cargo, contrasena);
    const partida = (await partidasEn(DESPUES_DE_NACER)).find(({ registroId }) => registroId === cargo)!;
    const tipos = new Map([['USD', { inicio: TipoDeCambio.crear('7.4'), cierre: TipoDeCambio.crear('7.8') }]]);

    const lineas = calcularDiferencial({
      metodo: 'acumulativo',
      partidas: [partida],
      tipos,
      desde: DESPUES_DE_NACER.desde,
    });

    expect(lineas.map(({ naturaleza }) => naturaleza)).toContain('reversion_por_anulacion');
  });

  it('lo que nació y se anuló en el mismo mes no deja rastro', async () => {
    const { cargo, contrasena } = await d.proveedorConCargo();
    await anular(cargo, contrasena);

    const partidas = await partidasEn(MES_DEL_NACIMIENTO);

    expect(partidas.some(({ registroId }) => registroId === cargo)).toBe(false);
  });

  it('en un mes posterior a la anulación ya no aparece', async () => {
    const { cargo, contrasena } = await d.proveedorConCargo();
    await anular(cargo, contrasena);

    const partidas = await partidasEn({ desde: haceDias(-1), hasta: haceDias(-30) });

    expect(partidas.some(({ registroId }) => registroId === cargo)).toBe(false);
  });
});
