import type { Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarPreguntaDeVenta } from '@/modulos/core/composables/usar-pregunta-de-venta';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import { preguntaDe, type RespuestaSobreLasVentas } from '@/modulos/core/utilidades/ventas-anotadas';
import { textoDeListo } from '@/modulos/core/utilidades/ventas-del-dia';
import { apiDteEmitidos, type DteEmitido, type PeticionDeRegistro } from '../../servicios/dte-emitidos.api';
import { apiLigas } from '../../servicios/ligas.api';
import type { ResultadoDelRegistro } from './usar-registro-de-filas';

export interface DatosDeLasPreguntas {
  filas: Ref<DteEmitido[]>;
  resultado: Ref<ResultadoDelRegistro | null>;
  /** Lo que hay que mandar para registrar una sola fila, con sus clientes nuevos. */
  peticionDe: (id: string) => PeticionDeRegistro;
  alRegistrar: (id: string) => unknown;
}

type Registrada = ResultadoDelRegistro['registradas'][number];

function avisarDelDia(filas: readonly DteEmitido[], id: string, { ventasAnotadas }: RespuestaSobreLasVentas): void {
  const { serie, numero } = filas.find((fila) => fila.id === id)!;
  usarAvisos().exito(textoDeListo(ventasAnotadas!.length, `${serie}-${numero}`));
}

/** La fila deja de estar por contestar y pasa a las registradas. */
function darPorRegistrada(resultado: ResultadoDelRegistro, registrada: Registrada): ResultadoDelRegistro {
  return {
    ...resultado,
    registradas: [...resultado.registradas, registrada],
    porContestar: resultado.porContestar.filter((fila) => fila.id !== registrada.id),
  };
}

async function registrarUna(datos: DatosDeLasPreguntas, id: string, respuesta: RespuestaSobreLasVentas) {
  const peticion = { ...datos.peticionDe(id), respuestas: [{ id, ...respuesta }] };
  const [fila] = (await apiDteEmitidos.registrar(peticion)).resultados;
  const sinRespuesta = { codigo: 'sin_respuesta', mensaje: 'No se registró.' };
  if (!fila || 'error' in fila) throw new ErrorApi(409, fila?.error ?? sinRespuesta);
  if (datos.resultado.value) datos.resultado.value = darPorRegistrada(datos.resultado.value, fila);
  if (respuesta.facturaDelDia) avisarDelDia(datos.filas.value, id, respuesta);
  await datos.alRegistrar(id);
}

/** «Contestar» en la ventana «Registrar»: la misma pregunta que al registrar a mano, fila por fila. */
export function usarPreguntasDeLaBandeja(datos: DatosDeLasPreguntas) {
  let actual = '';
  const filaDe = (id: string) => datos.filas.value.find((fila) => fila.id === id);
  const pregunta = usarPreguntaDeVenta({
    buscar: (dia) => {
      const fila = filaDe(actual)!;
      const cliente = fila.borrador.clienteId ?? fila.propuesta?.clienteId ?? null;
      const localidadId = fila.propuesta?.localidadId;
      return apiLigas.porLigar(cliente, fila.fechaEmision, { dia, localidadId });
    },
    responder: (respuesta) => registrarUna(datos, actual, respuesta),
  });

  function contestar(id: string): void {
    const fila = filaDe(id);
    const halladas = preguntaDe(datos.resultado.value?.porContestar.find((una) => una.id === id)?.error);
    if (!fila || !halladas) return;
    actual = id;
    const localidadId = fila.propuesta?.localidadId;
    pregunta.preguntar(halladas, { totalCentavos: aCentavos(fila.total) ?? 0, fecha: fila.fechaEmision, localidadId });
  }

  return { pregunta, contestar };
}
