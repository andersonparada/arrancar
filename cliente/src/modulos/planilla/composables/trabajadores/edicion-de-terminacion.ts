import type { CausaDeFin, DatosDeTerminacion } from '../../servicios/trabajadores.api';

/** La ventana «Terminar relación». */
export interface EdicionDeTerminacion {
  abierta: boolean;
  fechaDeFin: string;
  causaDeFin: CausaDeFin | null;
  /** La casilla general: revisó que la terminación no viola una protección contra el despido. Sin ella el servidor no termina la relación. */
  confirmoSinInamovilidad: boolean;
  /** La renuncia o el acuerdo constan por escrito, son libres y la empresa conserva el documento: solo en renuncia y mutuo acuerdo. */
  confirmoRenunciaEscritaYVoluntaria: boolean;
  /** Opcional (o exigida por la empresa): cuándo se ratificó la renuncia o el acuerdo ante la Inspección General de Trabajo. */
  ratificadaEn: string;
  actaDeRatificacion: string;
}

export const terminacionCerrada = (): EdicionDeTerminacion => ({
  abierta: false,
  fechaDeFin: '',
  causaDeFin: null,
  confirmoSinInamovilidad: false,
  confirmoRenunciaEscritaYVoluntaria: false,
  ratificadaEn: '',
  actaDeRatificacion: '',
});

/** Si la causa es renuncia o mutuo acuerdo y la empresa exige la constancia, la ventana pide la casilla de renuncia. */
export const pideConstanciaDeRenuncia = (causa: CausaDeFin | null, exigir: boolean): boolean =>
  exigir && (causa === 'renuncia' || causa === 'mutuo_acuerdo');

/** La ventana «Terminar relación» recién abierta: sin fecha, sin causa y con las casillas sin marcar. */
export const terminacionAbierta = (): EdicionDeTerminacion => ({ ...terminacionCerrada(), abierta: true });

/** Lo que se manda al servidor al terminar: la fecha, la causa, las casillas y, en renuncias y acuerdos, la ratificación si se anotó. */
export function datosDeTerminacion(edicion: EdicionDeTerminacion): DatosDeTerminacion {
  const renuncia = pideConstanciaDeRenuncia(edicion.causaDeFin, true);
  const ratificada = edicion.ratificadaEn.trim() !== '' || edicion.actaDeRatificacion.trim() !== '';
  const datos: DatosDeTerminacion = {
    fechaDeFin: edicion.fechaDeFin,
    causaDeFin: edicion.causaDeFin as CausaDeFin,
    confirmoSinInamovilidad: edicion.confirmoSinInamovilidad,
    confirmoRenunciaEscritaYVoluntaria: renuncia && edicion.confirmoRenunciaEscritaYVoluntaria,
  };
  if (renuncia && ratificada)
    datos.ratificacion = { fecha: edicion.ratificadaEn, acta: edicion.actaDeRatificacion.trim() };
  return datos;
}

/**
 * El texto de la casilla de la renuncia o del acuerdo: se pide en toda renuncia y todo mutuo acuerdo, no solo a algunas
 * personas. La versión que acepta la persona queda en la auditoría del servidor (`renuncia-2026-12-16`).
 */
export const TEXTO_DE_LA_CASILLA_DE_RENUNCIA =
  'La renuncia (o el acuerdo) consta por escrito, firmada por la persona trabajadora, fue libre y voluntaria, y la empresa conserva el documento';

/**
 * El texto de la casilla general de toda terminación (el mismo para todas, sin marcar): no obliga a afirmar que nadie está
 * protegida. No es configurable porque es un control. La versión aceptada queda en la auditoría del servidor
 * (`inamovilidad-2026-12-16`): súbala allá cuando este texto cambie.
 */
export const TEXTO_DE_LA_CASILLA_DE_INAMOVILIDAD =
  'Revisé que esta terminación no viola una protección contra el despido (embarazo, lactancia, afiliación o directiva sindical, o conflicto colectivo en trámite) o que, si la hay, la terminación es una renuncia o un acuerdo voluntario, o cuenta con la autorización escrita del juzgado de trabajo';

/** El aviso de la ficha con «Madre trabajadora» marcada: sigue aunque se marque la casilla. */
export const AVISO_DE_MADRE_AL_TERMINAR =
  'En la ficha figura como madre trabajadora: puede estar protegida contra la terminación (CT arts. 151 c y 153). Revíselo antes de continuar.';
