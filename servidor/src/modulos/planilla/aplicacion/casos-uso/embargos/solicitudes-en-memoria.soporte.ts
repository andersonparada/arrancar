import { SolicitudesDeEmbargo, type DependenciasDeSolicitudes } from './solicitudes-de-embargo.js';

/** Para las pruebas de los descuentos que no son embargos: la base nunca pide una segunda persona. */
export const sinSegundaPersona = () =>
  new SolicitudesDeEmbargo({
    reglas: {
      bloquear: async () => undefined,
      bloquearPersona: async () => undefined,
      tiposPorAutorizar: async () => [],
      necesitaAltaAnterior: async () => false,
    },
  } as unknown as DependenciasDeSolicitudes);
