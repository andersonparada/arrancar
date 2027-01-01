/**
 * Textos de ayuda de las pantallas de Presupuestos (el botón «¿Cómo se usa?» y los estados vacíos).
 * Tono: usted, verbo al inicio, frases cortas. Lo que describe la app se comprueba contra el código.
 */
import type { VacioDeLista } from '@/modulos/core/ayuda/vacio-de-lista';
import type { AyudaDePantalla } from '@/modulos/core/tipos';

export const AYUDA_PRESUPUESTOS = {
  rubros: {
    para: 'Los rubros son los renglones con que se arma el presupuesto, como «Luz», «Fertilizantes» o «Ventas».',
    pasos: [
      'Pulse «Nuevo rubro».',
      'Escriba el nombre y elija qué es: gasto, compra, inversión, ingreso o solo dinero.',
      'Guarde. También puede crearlos sin salir del presupuesto.',
      'Para dejar de usar uno, edítelo y apague «Activo».',
    ],
  },
  presupuestos: {
    para: 'Aquí están los presupuestos: lo que espera gastar, comprar y recibir, mes por mes.',
    pasos: [
      'Pulse «Nuevo presupuesto» y revise el nombre y los meses.',
      'Anote cada cosa una sola vez, como «cada mes» o «una vez».',
      'Cuando esté completo, pulse «Guardar y usar».',
    ],
  },
  fichaDePresupuesto: {
    para: 'Anote lo que espera y revise los totales de cada mes.',
    pasos: [
      'Elija el rubro, diga si es «Cada mes» o «Una vez», escriba cuánto y pulse «Agregar».',
      'Para corregir un mes, escriba sobre la casilla: se guarda al salir de ella.',
      'Pulse «Guardar y usar» cuando esté completo.',
      'En un presupuesto en uso, toque un monto para ampliarlo, reducirlo o trasladarlo.',
      'Si en un presupuesto en uso surge algo que no estaba, pulse «Agregar algo no previsto».',
      'También puede llenar un borrador con «Importar», desde una plantilla de Excel.',
    ],
  },
  formularioDePresupuesto: {
    para: 'Diga cómo se llama el presupuesto y qué meses cubre.',
    pasos: ['Revise el nombre propuesto.', 'Elija en qué mes empieza y cuántos dura.', 'Pulse «Continuar».'],
  },
  comoVa: {
    para: 'Vea cuánto lleva gastado contra lo que presupuestó, rubro por rubro.',
    pasos: [
      'Elija el presupuesto. Si quiere un solo mes, cámbielo en «Qué ver».',
      'Lea lo de arriba de cada sección: cuánto le queda o por cuánto se pasó.',
      'Toque «Mes por mes» para ver en qué mes se gastó.',
      'Use «Imprimir» o «Exportar» para guardarlo o llevarlo.',
    ],
  },
  dinero: {
    para: 'Vea si le alcanza el dinero en los próximos meses y en cuál le falta.',
    pasos: [
      'Lea la respuesta de arriba. «Ver» abre el mes del que habla.',
      'Conteste lo atrasado: si todavía lo va a gastar o a recibir, si ya pasó o si ya no.',
      'Abra un mes para ver lo que entra y lo que sale. Con «Marcar» diga que ya se hizo, muévalo o quítelo.',
      'Si un impuesto calculado no es el que va a pagar, pulse «Cambiar».',
      'Deje apagado «Paga IVA» en los rubros sin IVA, como los intereses.',
      'Use «Imprimir» o «Exportar» para guardarlo o llevarlo.',
    ],
  },
  // generador: ayuda
} satisfies Record<string, AyudaDePantalla>;

export const VACIOS_PRESUPUESTOS = {
  rubros: {
    titulo: 'Todavía no hay rubros',
    descripcion: 'Un rubro es algo que paga, compra o cobra, como «Luz» o «Ventas».',
    accion: 'Crear el primero',
  },
  presupuestos: {
    titulo: 'Todavía no hay presupuestos',
    descripcion: 'Anote lo que espera cada mes y sabrá cuánto necesita. Toma pocos minutos.',
    accion: 'Hacer el primero',
  },
  // generador: vacios
} satisfies Record<string, VacioDeLista>;
