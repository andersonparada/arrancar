/** Otro trabajador tomó la solicitud: este ya no escribe nada. */
export class TomaPerdida extends Error {
  constructor() {
    super('El turno sobre la solicitud ya no es de este trabajador.');
  }
}
