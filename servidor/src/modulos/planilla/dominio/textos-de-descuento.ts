import { esEmbargo, type ClaseDeDescuento } from './datos-de-descuento.js';

export const ANTICIPO_PAGADO_NO_SE_CORRIGE =
  'Un anticipo ya pagado no se corrige. Si se registró mal, anúlelo y registre el correcto. No lo termine: eso le ' +
  'perdona el saldo';

/** Qué hacer con un descuento que ya se descontó, según su clase (§37.29, 4): la tarjeta y el rechazo dicen lo mismo. */
export function textoDeYaDescontado(clase: ClaseDeDescuento): string {
  if (clase === 'anticipo') {
    return (
      'Ya se descontó en una planilla. Si la persona no recibió el dinero, no lo termine: devuélvale lo descontado en ' +
      '"Reintegros", deje de descontarle y consulte a su contador. Si lo recibió y se le perdona el resto, termínelo'
    );
  }
  if (clase === 'deuda_con_el_patrono') {
    return (
      'Ya se descontó en una planilla. Si la persona no debía ese dinero, no la termine: devuélvale lo descontado en ' +
      '"Reintegros", deje de descontarle y consulte a su contador. Si la debía y se le perdona el resto, termínela'
    );
  }
  if (esEmbargo(clase)) {
    return (
      'Ya se descontó en una planilla: no se edita ni se anula. Los datos del oficio, la fecha en que se recibió y a ' +
      'quién se entrega se corrigen por aparte, sin terminarlo. Termínelo solo si el juzgado manda dejar de descontar'
    );
  }
  return (
    'Ya se descontó en una planilla: termínelo para que deje de descontarse. Si no correspondía, primero devuelva lo ' +
    'descontado en "Reintegros" y después termínelo'
  );
}

/** El descuento ya descontó en planillas: no se edita ni se anula, solo se termina. */
