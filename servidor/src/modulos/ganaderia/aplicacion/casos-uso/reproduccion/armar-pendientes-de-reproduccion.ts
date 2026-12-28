import { pareCamada } from '../../../dominio/especies.js';
import { diasEntre, sumarDias } from '../../../dominio/ganancia-diaria.js';
import { esCriaPorDestetar } from '../../../dominio/destete.js';
import { estadoReproductivo } from '../../../dominio/estado-reproductivo.js';
import { parametroDeEspecie, type ValoresPorEspecie } from '../../../dominio/parametros-de-especie.js';
import type {
  CamadaSinCerrar,
  CriaEnElHato,
  HembraConEventos,
  HembraPendienteDto,
  PendientesDeReproduccionDto,
} from '../../dto/pendientes-de-reproduccion.dto.js';
import {
  agregarPendientesDeCerda,
  camadasPorDestetar,
  pendiente,
  yaNoSeDiagnostica,
} from './armar-pendientes-de-cerdas.js';
import { fechaProbableVigente } from './armar-reproduccion-de-la-hembra.js';

/** Los días configurados por especie que mueven las listas. */
export interface ParametrosDeLosPendientes {
  diasParaDiagnostico: ValoresPorEspecie;
  diasAntesDelPartoParaSecar: ValoresPorEspecie;
  diasDeDestete: ValoresPorEspecie;
  diasDeGestacion?: ValoresPorEspecie;
}

const masReciente = (fechas: readonly string[]): string | null => [...fechas].sort().at(-1) ?? null;

const masNuevo = <T extends { fecha: string }>(filas: readonly T[]): T | null =>
  [...filas].sort((a, b) => a.fecha.localeCompare(b.fecha)).at(-1) ?? null;

const desteteDelParto = ({ destetes }: HembraConEventos, partoId: string | undefined): string | null =>
  destetes.find((d) => d.partoId === partoId)?.fecha ?? null;

const ultimoSecadoDe = ({ lactancias }: HembraConEventos): string | null =>
  masReciente(lactancias.flatMap((l) => (l.motivoDeCierre === 'secado' && l.hasta ? [l.hasta] : [])));

/** Lo que se sabe de una hembra para decidir sus pendientes. */
function situacionDe(hembra: HembraConEventos) {
  const ultimoParto = masNuevo(hembra.partos);
  const ultimoDiagnostico = masNuevo(hembra.diagnosticos);
  const ultimoServicio = masReciente(hembra.servicios);
  const estado = estadoReproductivo({
    ultimoServicio,
    ultimoDiagnostico: ultimoDiagnostico && { fecha: ultimoDiagnostico.fecha, resultado: ultimoDiagnostico.resultado },
    ultimoParto: ultimoParto && {
      ...ultimoParto,
      sinCrias: ultimoParto.criasVivas === 0 && pareCamada(hembra.especie),
    },
    ultimoSecado: ultimoSecadoDe(hembra),
    ultimoDestete: desteteDelParto(hembra, ultimoParto?.id),
  });
  const fechaDeParto = ultimoParto?.fecha ?? null;
  const fechaProbable = fechaProbableVigente(estado, hembra.diagnosticos, fechaDeParto);
  const enLactancia = hembra.lactancias.some((l) => l.hasta === null);
  return { estado, ultimoServicio, ultimoParto: fechaDeParto, fechaProbable, enLactancia };
}

type Situacion = ReturnType<typeof situacionDe>;

/** El día en que toca palpar a la servida, o `null` si no es una servida o la especie no lo usa. */
function fechaParaPalpar(situacion: Situacion, dias: number | null): string | null {
  if (situacion.estado !== 'servida' || !situacion.ultimoServicio || dias === null) return null;
  return sumarDias(situacion.ultimoServicio, dias);
}

/** El día en que toca secar a la preñada en lactancia, o `null` si no aplica. */
function fechaParaSecar(situacion: Situacion, dias: number | null): string | null {
  if (situacion.estado !== 'prenada' || !situacion.enLactancia || !situacion.fechaProbable || dias === null)
    return null;
  return sumarDias(situacion.fechaProbable, -dias);
}

function agregarPendientes(
  resultado: PendientesDeReproduccionDto,
  hembra: HembraConEventos,
  parametros: ParametrosDeLosPendientes,
): void {
  const { hoy } = resultado;
  const situacion = situacionDe(hembra);
  const { especie } = hembra;
  const palpar = fechaParaPalpar(
    situacion,
    parametroDeEspecie('diasParaDiagnostico', especie, parametros.diasParaDiagnostico),
  );
  const secar = fechaParaSecar(
    situacion,
    parametroDeEspecie('diasAntesDelPartoParaSecar', especie, parametros.diasAntesDelPartoParaSecar),
  );
  const yaPaso = pareCamada(especie) && yaNoSeDiagnostica(situacion, hoy);
  if (palpar && palpar <= hoy && !yaPaso) resultado.porPalpar.push(pendiente(hembra, palpar, hoy));
  if (secar && secar <= hoy) resultado.porSecar.push(pendiente(hembra, secar, hoy));
  agregarPartoEsperado(resultado, hembra, { situacion, parametros });
}

/** Las cerdas avisan el parto solo cuando está cerca y suman sus listas. */
function agregarPartoEsperado(
  resultado: PendientesDeReproduccionDto,
  hembra: HembraConEventos,
  { situacion, parametros }: { situacion: Situacion; parametros: ParametrosDeLosPendientes },
): void {
  if (pareCamada(hembra.especie)) {
    const gestacion = parametroDeEspecie('diasDeGestacion', hembra.especie, parametros.diasDeGestacion);
    agregarPendientesDeCerda(resultado, hembra, { situacion, gestacion });
  } else if (situacion.fechaProbable) {
    resultado.proximosPartos.push(pendiente(hembra, situacion.fechaProbable, resultado.hoy));
  }
}

/** Las crías a las que ya pasaron los días de destete de su especie (las especies sin ese dato no aparecen). */
function criasPorDestetar(crias: CriaEnElHato[], hoy: string, dias: ValoresPorEspecie): HembraPendienteDto[] {
  return crias.flatMap((cria) => {
    const diasDeDestete = parametroDeEspecie('diasDeDestete', cria.especie, dias);
    if (diasDeDestete === null || !esCriaPorDestetar(cria)) return [];
    const toca = sumarDias(cria.fechaDeNacimiento, diasDeDestete);
    return toca <= hoy
      ? [
          {
            animalId: cria.id,
            arete: cria.arete,
            nombre: cria.nombre,
            madreArete: cria.madreArete,
            especie: cria.especie,
            fechaIndicada: toca,
            diasDeAtraso: diasEntre(toca, hoy),
          },
        ]
      : [];
  });
}

const masAntiguaPrimero = (a: HembraPendienteDto, b: HembraPendienteDto) =>
  a.fechaIndicada.localeCompare(b.fechaIndicada) || a.animalId.localeCompare(b.animalId);

/**
 * Arma las listas de pendientes: el estado de cada hembra se deriva de sus eventos, igual que en su ficha, y las
 * cerdas suman las suyas (repite celo, camadas por destetar y destetadas sin servir). Cada lista va de la fecha más
 * antigua a la más reciente.
 */
export function armarPendientesDeReproduccion(
  entrada: { hembras: HembraConEventos[]; crias: CriaEnElHato[]; camadas?: CamadaSinCerrar[]; hoy: string },
  parametros: ParametrosDeLosPendientes,
): PendientesDeReproduccionDto {
  const resultado: PendientesDeReproduccionDto = {
    hoy: entrada.hoy,
    porPalpar: [],
    porSecar: [],
    proximosPartos: [],
    porDestetar: criasPorDestetar(entrada.crias, entrada.hoy, parametros.diasDeDestete),
    porRepetirCelo: [],
    camadasPorDestetar: camadasPorDestetar(entrada.camadas ?? [], entrada.hoy, parametros.diasDeDestete),
    destetadasSinServir: [],
  };
  for (const hembra of entrada.hembras) agregarPendientes(resultado, hembra, parametros);
  for (const lista of Object.values(resultado)) if (Array.isArray(lista)) lista.sort(masAntiguaPrimero);
  return resultado;
}
