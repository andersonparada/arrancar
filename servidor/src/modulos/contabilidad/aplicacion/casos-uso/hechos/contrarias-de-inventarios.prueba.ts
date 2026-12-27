import { describe, expect, it } from 'vitest';
import { partidaContraria, type Contraria } from '../../../dominio/hechos/partida-contraria.js';
import type { ContextoDeReglas, EventoParaRegla, LineaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import { partidasDeAlta } from '../../../dominio/hechos/plan-de-hecho.js';
import { catalogoDeReglasDeContabilizacion } from '../../../dominio/hechos/reglas-de-contabilizacion.js';
import { ContrariasDeLoRecogido } from './contrarias-de-lo-recogido.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

/** Las filas de CT-ORI-r1: qué carga y qué abona anular cada cosa de Inventarios que la apertura ya traía. */

const CONTEXTO = { fechaDeInicio: '2026-02-01', ejerciciosCerrados: new Set<number>() } as unknown as ContextoDeReglas;
const FECHA = '2026-01-10';
const VERSION_1 = ['salida_por_venta', 'devolucion_de_venta', 'devolucion_de_obra'];

const evento = (nombre: string, datos: object): EventoParaRegla => ({
  id: nombre,
  nombre: `inventarios.${nombre}`,
  version: VERSION_1.includes(nombre) ? 1 : 2,
  datos: { documentoId: 'i', deterioroId: 'det', numero: 1, fecha: FECHA, ...datos },
  ocurridoEn: new Date('2026-03-05T12:00:00Z'),
});

const planear = (uno: EventoParaRegla) => catalogoDeReglasDeContabilizacion().de(uno.nombre)!.planear(uno, CONTEXTO);

async function contrariaDe(alta: EventoParaRegla): Promise<Contraria> {
  const delDeterioro = alta.nombre.includes('deterioro');
  const anulacion = evento(delDeterioro ? 'deterioro_anulado' : 'documento_anulado', {});
  const plan = planear(anulacion);
  if (plan.tipo !== 'cancelacion') throw new Error('Se esperaba una cancelación.');
  const contraria = new ContrariasDeLoRecogido({} as DependenciasDeHechos).de(
    { evento: anulacion, contexto: CONTEXTO, cancelacion: plan.cancelacion, origenCorregido: null },
    { evento: alta, partidas: partidasDeAlta(planear(alta)) },
  );
  if (!contraria) throw new Error('No sabe armar la contraria.');
  const informado = { modulos: new Set(['inventarios']), destino: contraria.destino };
  return partidaContraria(await contraria.candidatas(), informado);
}

/** Lo neto de cada rol: positivo carga, negativo abona. */
function netas(lineas: readonly LineaPlanificada[]): Record<string, number> {
  const por: Record<string, number> = {};
  for (const { rol, debe, haber } of lineas) por[rol] = (por[rol] ?? 0) + debe - haber;
  return por;
}

const renglon = (costoCentavos: number, mas: object = {}) => ({
  tipoDeInventario: 'suministros',
  costoCentavos,
  conceptoDeGastoId: 'con-1',
  ...mas,
});

const salida = (destino: object) =>
  evento('salida_registrada', { conceptoDeGastoId: 'con-1', destino: 'gasto', renglones: [renglon(100)], ...destino });

const ajuste = (causa: string, monto: number) =>
  evento('ajuste_aprobado', {
    numeroDeAjuste: 1,
    renglones: [renglon(monto, { causa, destinoDelSobrante: null, destinoOriginal: null })],
  });

/** Un flete o rebaja: lo que se queda en bodega y lo que ya salió. */
const costo = (clase: string, [enBodega, salido]: [number, number]) =>
  evento('costo_ajustado', {
    ...{ clase, documentoDeCompraId: 'd', moduloDeOrigen: null, obrasEnUso: [], ajusteDeLoSalido: 'segun_destino' },
    renglones: [renglon(enBodega + salido, { lineaEnPuente: true })],
    repartos: [
      {
        ...{ tipoDeInventario: 'suministros', absorbidoCentavos: enBodega, aResultadosCentavos: salido },
        porSalida: [
          {
            ...{ documentoId: 's', clase: 'salida', destino: 'gasto', conceptoDeGastoId: 'con-1' },
            montoCentavos: salido,
          },
        ],
      },
    ],
  });

const deterioro = (nombre: string, montoCentavos: number) => evento(nombre, { montoCentavos });

const INVENTARIO = 'inventario';
const TRANSITORIA = 'apertura_por_regularizar';
const PUENTE = 'puente_compras_de_inventario';
const ESTIMACION = 'estimacion_de_deterioro_de_inventarios';

type Fila = [string, EventoParaRegla, Record<string, number>];

const FILAS: Fila[] = [
  ['salida por consumo', salida({}), { [INVENTARIO]: 100, [TRANSITORIA]: -100 }],
  [
    'retiro del dueño',
    evento('salida_especial', { causa: 'retiro_del_dueno', renglones: [renglon(100)] }),
    { [INVENTARIO]: 100, [TRANSITORIA]: -100 },
  ],
  [
    'costo de una venta',
    evento('salida_por_venta', { renglones: [renglon(100)] }),
    { [INVENTARIO]: 100, [TRANSITORIA]: -100 },
  ],
  [
    'entrada manual',
    evento('entrada_registrada', { causa: 'aporte', documentoDeCompraId: null, renglones: [renglon(600)] }),
    { [TRANSITORIA]: 600, [INVENTARIO]: -600 },
  ],
  [
    'devolución de venta',
    evento('devolucion_de_venta', { renglones: [renglon(600, { tipoDeInventarioOriginal: 'suministros' })] }),
    { [TRANSITORIA]: 600, [INVENTARIO]: -600 },
  ],
  ['faltante', ajuste('sin_causa_exceptuada', 300), { [INVENTARIO]: 300, [TRANSITORIA]: -300 }],
  ['sobrante', ajuste('sobrante', 200), { [TRANSITORIA]: 200, [INVENTARIO]: -200 }],
  [
    'devolución a proveedor en la puente',
    evento('devolucion_a_proveedor', { documentoDeCompraId: 'd', renglones: [renglon(500, { lineaEnPuente: true })] }),
    { [INVENTARIO]: 500, [PUENTE]: -500 },
  ],
  ['flete', costo('costo_adicional', [300, 100]), { [PUENTE]: 400, [INVENTARIO]: -300, [TRANSITORIA]: -100 }],
  [
    'rebaja de costo',
    costo('rebaja_de_costo', [-300, -100]),
    { [PUENTE]: -400, [INVENTARIO]: 300, [TRANSITORIA]: 100 },
  ],
  ['deterioro', deterioro('deterioro_registrado', 800), { [ESTIMACION]: 800, [TRANSITORIA]: -800 }],
  ['reversión de deterioro', deterioro('deterioro_revertido', 250), { [TRANSITORIA]: 250, [ESTIMACION]: -250 }],
];

describe('la partida que quita lo de Inventarios que la apertura ya traía', () => {
  it.each(FILAS)('%s', async (...[, alta, esperado]) => {
    const contraria = await contrariaDe(alta);

    expect(contraria.tipo).toBe('partida');
    expect(netas(contraria.tipo === 'partida' ? contraria.lineas : [])).toEqual(esperado);
  });

  it('el material de una obra queda por revisar, también junto a otro renglón', async () => {
    expect(await contrariaDe(salida({ destino: 'obra_de_activo_fijo' }))).toEqual({ tipo: 'por_revisar' });
    expect(await contrariaDe(evento('devolucion_de_obra', { renglones: [renglon(100)] }))).toEqual({
      tipo: 'por_revisar',
    });
  });

  it('lo que no fue gasto dice contra qué se salda', async () => {
    const textoDe = async (alta: EventoParaRegla) => {
      const contraria = await contrariaDe(alta);
      const lineas = contraria.tipo === 'partida' ? contraria.lineas : [];
      return lineas.find(({ rol }) => rol === TRANSITORIA)!.descripcion;
    };

    const retiro = evento('salida_especial', { causa: 'retiro_del_dueno', renglones: [renglon(100)] });
    expect(await textoDe(retiro)).toContain('Se salda contra Retiros del propietario');
    const entrada = evento('entrada_registrada', {
      ...{ causa: 'aporte', documentoDeCompraId: null, renglones: [renglon(600)] },
    });
    expect(await textoDe(entrada)).toContain('Se salda contra la cuenta que recibió esa entrada');
    expect(await textoDe(salida({}))).toContain('Se salda contra el gasto');
  });
});
