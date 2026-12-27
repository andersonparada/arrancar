import { describe, expect, it } from 'vitest';
import { claseDeLaAnulacion } from '../../../dominio/hechos/anulaciones-de-lo-recogido.js';
import { partidaContraria, type Contraria } from '../../../dominio/hechos/partida-contraria.js';
import type { ContextoDeReglas, EventoParaRegla, LineaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import { partidasDeAlta } from '../../../dominio/hechos/plan-de-hecho.js';
import { catalogoDeReglasDeContabilizacion } from '../../../dominio/hechos/reglas-de-contabilizacion.js';
import { ContrariasDeLoRecogido } from './contrarias-de-lo-recogido.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

/** Las filas de CT-ORI-r2a: qué carga y qué abona anular un fondo, reposición, arqueo o anticipo ya recogidos. */

const CONTEXTO = { fechaDeInicio: '2026-09-01', ejerciciosCerrados: new Set<number>() } as unknown as ContextoDeReglas;
const FECHA = '2026-08-10';

const evento = (nombre: string, datos: object): EventoParaRegla => ({
  id: nombre,
  nombre,
  version: 1,
  datos: {
    ...{ fondoId: 'f', cambioId: 'c', reposicionId: 'r', arqueoId: 'a', anticipoId: 'n' },
    ...{ numero: 1, fecha: FECHA, fechaDeAnulacion: '2026-10-05', cuentaBancariaId: 'b', ...datos },
  },
  ocurridoEn: new Date('2026-10-05T12:00:00Z'),
});

const planear = (uno: EventoParaRegla) => catalogoDeReglasDeContabilizacion().de(uno.nombre)!.planear(uno, CONTEXTO);

async function contrariaDe(alta: EventoParaRegla, anulacion: EventoParaRegla): Promise<Contraria> {
  const plan = planear(anulacion);
  if (plan.tipo !== 'cancelacion') throw new Error('Se esperaba una cancelación.');
  const contraria = new ContrariasDeLoRecogido({} as DependenciasDeHechos).de(
    { evento: anulacion, contexto: CONTEXTO, cancelacion: plan.cancelacion, origenCorregido: null },
    { evento: alta, partidas: partidasDeAlta(planear(alta)) },
  );
  if (!contraria) throw new Error('No sabe armar la contraria.');
  const informado = {
    modulos: new Set(['bancos', 'caja-chica', 'cuentas-por-liquidar']),
    destino: contraria.destino,
  };
  return partidaContraria(await contraria.candidatas(), informado);
}

/** Lo neto de cada rol: positivo carga, negativo abona. */
function netas(lineas: readonly LineaPlanificada[]): Record<string, number> {
  const por: Record<string, number> = {};
  for (const { rol, debe, haber } of lineas) por[rol] = (por[rol] ?? 0) + debe - haber;
  return por;
}

const BANCO = 'cuenta_bancaria';
const CAJA = 'caja_chica';
const TRANSITORIA = 'apertura_por_regularizar';

const conInverso = { anulacionEnBancos: 'con_inverso' };
const fondo = evento('caja-chica.fondo_abierto', { nombre: 'F', custodio: 'C', montoCentavos: 5000 });
const aumento = evento('caja-chica.monto_del_fondo_cambiado', { tipo: 'aumento', montoCentavos: 700 });
const reposicion = evento('caja-chica.reposicion_registrada', { montoCentavos: 1800 });
const anticipo = evento('cuentas-por-liquidar.anticipo_entregado', { beneficiario: 'P', montoCentavos: 3000 });
const arqueo = (diferenciaCentavos: number, destinoDelFaltante: string | null = null) =>
  evento('caja-chica.arqueo_registrado', { diferenciaCentavos, destinoDelFaltante });

const cambioAnulado = (tipo: string) => evento('caja-chica.cambio_de_monto_anulado', { tipo, ...conInverso });
const arqueoAnulado = evento('caja-chica.arqueo_anulado', {});

type Fila = [string, EventoParaRegla, EventoParaRegla, Record<string, number>];

const FILAS: Fila[] = [
  ['apertura del fondo', fondo, cambioAnulado('apertura'), { [BANCO]: 5000, [CAJA]: -5000 }],
  ['aumento del fondo', aumento, cambioAnulado('aumento'), { [BANCO]: 700, [CAJA]: -700 }],
  ['reposición', reposicion, evento('caja-chica.reposicion_anulada', conInverso), { [BANCO]: 1800, [CAJA]: -1800 }],
  ['faltante como pérdida', arqueo(-50, 'perdida'), arqueoAnulado, { [CAJA]: 50, [TRANSITORIA]: -50 }],
  ['faltante por cobrar', arqueo(-50, 'cobrar_al_custodio'), arqueoAnulado, { [CAJA]: 50, [TRANSITORIA]: -50 }],
  ['sobrante', arqueo(30), arqueoAnulado, { [TRANSITORIA]: 30, [CAJA]: -30 }],
  [
    'anticipo',
    anticipo,
    evento('cuentas-por-liquidar.anticipo_anulado', conInverso),
    { [BANCO]: 3000, anticipos_por_liquidar: -3000 },
  ],
];

describe('la partida que quita un fondo, reposición, arqueo o anticipo que la apertura ya traía', () => {
  it.each(FILAS)('%s', async (...[, alta, anulacion, esperado]) => {
    const contraria = await contrariaDe(alta, anulacion);

    expect(contraria.tipo).toBe('partida');
    expect(netas(contraria.tipo === 'partida' ? contraria.lineas : [])).toEqual(esperado);
  });

  it('con inverso en Bancos cuenta hasta el día de anular; sin él, no cuenta en ningún corte', () => {
    for (const nombre of ['caja-chica.reposicion_anulada', 'cuentas-por-liquidar.anticipo_anulado']) {
      expect(claseDeLaAnulacion(evento(nombre, conInverso))).toBe('por_fecha');
      expect(claseDeLaAnulacion(evento(nombre, { anulacionEnBancos: 'sin_inverso' }))).toBe('retroactiva');
    }
    expect(claseDeLaAnulacion(arqueoAnulado)).toBe('por_fecha');
  });
});
