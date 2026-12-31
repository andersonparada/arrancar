/** Lo que falta, por campo, antes de confirmar una devolución. Sin Vue. */
import { centavosDeMonto, errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DatosParaDevolver, LineaParaDevolver } from '../../servicios/devoluciones-de-venta.api';
import {
  cantidadDe,
  comoCantidad,
  componentesDe,
  diezmilesimas,
  lineasVisibles,
  lotesConSaldo,
  parteDelComponente,
  pideLotes,
  sumaDeLotes,
} from './cuentas-de-devolucion';
import { pideClienteDelSaldo } from './devolucion-certificada';
import { erroresDeLoHecho } from './lo-hecho-al-momento';
import { faltaElTurno, medioElegido, porBancos, type Reparto } from './dinero-de-la-devolucion';
import { repartoDeLaEdicion, type EdicionDeLaDevolucion } from './edicion-de-devolucion-de-venta';

export type Errores = Record<string, string>;

/** El aviso mientras escribe: la cantidad y lo que queda, en diezmilésimas. */
export function avisoDeExcedida(linea: LineaParaDevolver, cantidad: number): string | undefined {
  const quedan = diezmilesimas(linea.porDevolver) ?? 0;
  return cantidad > quedan ? `Solo quedan ${comoCantidad(quedan)} por devolver.` : undefined;
}

function errorDeLaCantidad(linea: LineaParaDevolver, edicion: EdicionDeLaDevolucion): string | null {
  const cantidad = cantidadDe(linea, edicion);
  if (cantidad === null) return 'Escriba solo el número, con hasta 4 decimales.';
  if (cantidad === 0) return null;
  const excedida = avisoDeExcedida(linea, cantidad);
  if (excedida) return excedida;
  if (linea.tipo === 'combo' && cantidad % 10_000 !== 0) return 'Un combo se devuelve solo entero.';
  return null;
}

function errorDelLote(linea: LineaParaDevolver, edicion: EdicionDeLaDevolucion): Errores {
  const pasados = lotesConSaldo(linea).filter(
    (s) => (diezmilesimas(edicion.lotes[s.movimientoDeSalidaId]) ?? 0) > (diezmilesimas(s.porDevolver) ?? 0),
  );
  return Object.fromEntries(
    pasados.map((s) => [`lote:${s.movimientoDeSalidaId}`, 'De este lote no salió tanto.'] as const),
  );
}

/** Los componentes de un combo con varios lotes deben sumar lo que corresponde al combo que vuelve. */
function erroresDelCombo(datos: DatosParaDevolver, combo: LineaParaDevolver, edicion: EdicionDeLaDevolucion) {
  const cantidad = cantidadDe(combo, edicion) ?? 0;
  const errores: Errores = {};
  for (const componente of componentesDe(datos, combo).filter(pideLotes)) {
    const parte = parteDelComponente(combo, componente, cantidad);
    if (cantidad > 0 && sumaDeLotes(componente, edicion.lotes) !== parte) {
      errores[`linea:${componente.lineaId}`] = `Reparta ${comoCantidad(parte)} entre los lotes.`;
    }
  }
  return errores;
}

function erroresDeLineas(datos: DatosParaDevolver, edicion: EdicionDeLaDevolucion): Errores {
  const errores: Errores = {};
  for (const linea of lineasVisibles(datos)) {
    const error = errorDeLaCantidad(linea, edicion);
    if (error) errores[`linea:${linea.lineaId}`] = error;
    Object.assign(errores, erroresDelCombo(datos, linea, edicion));
  }
  for (const linea of datos.lineas.filter(pideLotes)) Object.assign(errores, errorDelLote(linea, edicion));
  if (!lineasVisibles(datos).some((linea) => (cantidadDe(linea, edicion) ?? 0) > 0)) {
    errores.lineas = 'Escriba cuánto vuelve en al menos un producto.';
  }
  return errores;
}

const si = (condicion: boolean, campo: string, mensaje: string): Errores => (condicion ? { [campo]: mensaje } : {});

function erroresDeBancos(datos: DatosParaDevolver, edicion: EdicionDeLaDevolucion): Errores {
  const como = porBancos(datos, medioElegido(datos, edicion.medioId));
  return {
    ...si(como === 'cheque' && !edicion.chequeraId, 'chequeraId', 'Elija la chequera.'),
    ...si(como === 'nota_de_debito' && !edicion.cuentaBancariaId, 'cuentaBancariaId', 'Elija la cuenta.'),
  };
}

function erroresDeLaEntrega(datos: DatosParaDevolver, edicion: EdicionDeLaDevolucion): Errores {
  const medio = medioElegido(datos, edicion.medioId);
  return {
    ...si(!medio, 'medioId', 'Elija con qué se entrega el dinero.'),
    ...si(!edicion.recibidoPor.trim(), 'recibidoPor', 'Anote quién recibe el dinero.'),
    ...si(!!medio && !medio.esEfectivo && !edicion.referencia.trim(), 'referencia', 'Anote la referencia.'),
    ...erroresDeBancos(datos, edicion),
  };
}

function erroresDelDinero(datos: DatosParaDevolver, edicion: EdicionDeLaDevolucion, reparto: Reparto): Errores {
  const sinElegir = reparto.sobrante > 0 && !reparto.destino;
  const sinSalida = 'No hay cómo devolver el dinero: confirme el cheque o identifique al cliente de la venta.';
  const sinFicha = pideClienteDelSaldo(datos, reparto.aFavor) && !edicion.clienteDelSaldo;
  return {
    ...si(sinFicha, 'clienteDelSaldo', 'Busque y elija a quién queda el saldo.'),
    ...si(sinElegir, 'destino', reparto.posibles.length ? 'Diga qué hacer con el dinero que sobra.' : sinSalida),
    ...si(faltaElTurno(datos, reparto), 'turno', 'Abra un turno en la caja de la venta para entregar el dinero.'),
    ...(reparto.entregado > 0 ? erroresDeLaEntrega(datos, edicion) : {}),
  };
}

const AUTORIZACION = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function errorDelTotalDeLaNota(escrito: string, total: number): Errores {
  const mal = errorDeMonto(escrito);
  if (mal || centavosDeMonto(escrito) === total) return si(!!mal, 'nota.total', mal ?? '');
  return { 'nota.total': `La nota debe ser por ${formatearMonto(centavosATexto(total))}, lo que vuelve.` };
}

function erroresDeLaNota({ nota }: EdicionDeLaDevolucion, total: number): Errores {
  return {
    ...si(!nota.serie.trim(), 'nota.serie', 'Escriba la serie de la nota.'),
    ...si(!nota.numero.trim(), 'nota.numero', 'Escriba el número de la nota.'),
    ...si(!AUTORIZACION.test(nota.autorizacion.trim()), 'nota.autorizacion', 'Son los 36 caracteres de la nota.'),
    ...si(!nota.fechaDeEmision, 'nota.fechaDeEmision', 'Escriba la fecha de la nota.'),
    ...errorDelTotalDeLaNota(nota.total, total),
  };
}

/** No se entrega ni queda a favor más de lo que el cliente pagó. */
function errorDeLoCobrado({ maximoPorDevolver }: DatosParaDevolver, total: number): Errores {
  const maximo = aCentavos(maximoPorDevolver) ?? 0;
  const mensaje = `De esta venta puede devolver hasta ${formatearMonto(maximoPorDevolver)}: lo demás no se cobró en dinero.`;
  return si(total > maximo, 'lineas', mensaje);
}

/** Todo lo que falta, por campo, antes de confirmar. */
export function erroresDeLaDevolucion(datos: DatosParaDevolver, edicion: EdicionDeLaDevolucion): Errores {
  const lineas = erroresDeLineas(datos, edicion);
  const reparto = repartoDeLaEdicion(datos, edicion);
  return {
    ...lineas,
    ...erroresDeLoHecho(datos, edicion),
    ...errorDeLoCobrado(datos, reparto.total),
    ...(reparto.total > 0 ? erroresDelDinero(datos, edicion, reparto) : {}),
    ...(datos.clase === 'formal' && !datos.certificador && reparto.total > 0
      ? erroresDeLaNota(edicion, reparto.total)
      : {}),
    ...si(!edicion.motivo.trim(), 'motivo', 'Escriba por qué se devuelve.'),
  };
}
