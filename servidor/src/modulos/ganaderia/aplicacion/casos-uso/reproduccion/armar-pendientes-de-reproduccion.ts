import { diasEntre, sumarDias } from '../../../dominio/ganancia-diaria.js';
import { esCriaPorDestetar } from '../../../dominio/destete.js';
import { estadoReproductivo } from '../../../dominio/estado-reproductivo.js';
import { parametroDeEspecie, type ValoresPorEspecie } from '../../../dominio/parametros-de-especie.js';
import type {
  CriaEnElHato,
  HembraConEventos,
  HembraPendienteDto,
  PendientesDeReproduccionDto,
} from '../../dto/pendientes-de-reproduccion.dto.js';
import { fechaProbableVigente } from './armar-reproduccion-de-la-hembra.js';

/** Los días configurados por especie que mueven las listas. */
export interface ParametrosDeLosPendientes {
  diasParaDiagnostico: ValoresPorEspecie;
  diasAntesDelPartoParaSecar: ValoresPorEspecie;
  diasDeDestete: ValoresPorEspecie;
}

const masReciente = (fechas: readonly string[]): string | null => [...fechas].sort().at(-1) ?? null;

const pendiente = (hembra: HembraConEventos, fechaIndicada: string, hoy: string): HembraPendienteDto => ({
  animalId: hembra.id,
  arete: hembra.arete,
  especie: hembra.especie,
  fechaIndicada,
  diasDeAtraso: diasEntre(fechaIndicada, hoy),
});

/** Lo que se sabe de una hembra para decidir sus pendientes. */
function situacionDe(hembra: HembraConEventos) {
  const ultimoParto = [...hembra.partos].sort((a, b) => a.fecha.localeCompare(b.fecha)).at(-1) ?? null;
  const ultimoDiagnostico = [...hembra.diagnosticos].sort((a, b) => a.fecha.localeCompare(b.fecha)).at(-1) ?? null;
  const secados = hembra.lactancias.flatMap((l) => (l.motivoDeCierre === 'secado' && l.hasta ? [l.hasta] : []));
  const ultimoServicio = masReciente(hembra.servicios);
  const estado = estadoReproductivo({
    ultimoServicio,
    ultimoDiagnostico: ultimoDiagnostico && { fecha: ultimoDiagnostico.fecha, resultado: ultimoDiagnostico.resultado },
    ultimoParto,
    ultimoSecado: masReciente(secados),
  });
  const fechaProbable = fechaProbableVigente(estado, hembra.diagnosticos, ultimoParto?.fecha ?? null);
  const enLactancia = hembra.lactancias.some((l) => l.hasta === null);
  return { estado, ultimoServicio, fechaProbable, enLactancia };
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
  if (palpar && palpar <= hoy) resultado.porPalpar.push(pendiente(hembra, palpar, hoy));
  if (secar && secar <= hoy) resultado.porSecar.push(pendiente(hembra, secar, hoy));
  if (situacion.fechaProbable) resultado.proximosPartos.push(pendiente(hembra, situacion.fechaProbable, hoy));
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
 * Arma las listas «Por palpar», «Por secar», «Próximos partos» y «Por destetar» (esta, de las crías del hato): el estado de cada una se
 * deriva de sus eventos, igual que en su ficha. Cada lista va de la fecha más antigua a la más reciente.
 */
export function armarPendientesDeReproduccion(
  entrada: { hembras: HembraConEventos[]; crias: CriaEnElHato[]; hoy: string },
  parametros: ParametrosDeLosPendientes,
): PendientesDeReproduccionDto {
  const resultado: PendientesDeReproduccionDto = {
    hoy: entrada.hoy,
    porPalpar: [],
    porSecar: [],
    proximosPartos: [],
    porDestetar: [],
  };
  for (const hembra of entrada.hembras) agregarPendientes(resultado, hembra, parametros);
  resultado.porDestetar = criasPorDestetar(entrada.crias, entrada.hoy, parametros.diasDeDestete);
  resultado.porDestetar.sort(masAntiguaPrimero);
  resultado.porPalpar.sort(masAntiguaPrimero);
  resultado.porSecar.sort(masAntiguaPrimero);
  resultado.proximosPartos.sort(masAntiguaPrimero);
  return resultado;
}
