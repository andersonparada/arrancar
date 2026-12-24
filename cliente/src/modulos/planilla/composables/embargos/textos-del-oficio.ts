import type {
  AlcanceDeLoRetenido,
  AtrasosDelOficio,
  EntregaOrdenada,
  InicioSegunElOficio,
  OrigenDeLaHora,
  RespuestaSobreElExpediente,
} from '../../servicios/embargos.tipos';

export const NOMBRES_DE_ORIGEN_DE_LA_HORA: Record<OrigenDeLaHora, string> = {
  cedula: 'De la cédula de notificación',
  correo: 'Del correo',
  declaracion: 'Lo declara quien recibió',
  sello: 'Del sello de recibido',
};

export const NOMBRES_DE_ENTREGA: Record<EntregaOrdenada, string> = {
  al_beneficiario: 'Al beneficiario',
  al_juzgado: 'Al juzgado',
  a_una_cuenta: 'A una cuenta',
};

export const NOMBRES_DE_INICIO: Record<InicioSegunElOficio, string> = {
  fecha: 'Desde una fecha que dice el oficio',
  no_esta_claro: 'No está claro',
  no_lo_dice: 'No lo dice',
};

export const NOMBRES_DE_ATRASOS: Record<AtrasosDelOficio, string> = {
  no_esta_claro: 'No está claro',
  no_los_ordena: 'No los ordena',
  si: 'Sí',
};

export const NOMBRES_DE_ALCANCE: Record<AlcanceDeLoRetenido, string> = {
  no: 'No',
  no_lo_dice: 'No lo dice',
  si: 'Sí',
};

export const NOMBRES_DE_RESPUESTA: Record<RespuestaSobreElExpediente, string> = {
  nuevo_total: 'El nuevo total a retener',
  otra_parte: 'Otra parte de la misma orden',
  solo_el_aumento: 'Solo el aumento',
};

/** Las opciones de un selector, ordenadas por nombre. */
export const opcionesDe = <T extends string>(nombres: Record<T, string>): { valor: T; texto: string }[] =>
  (Object.entries(nombres) as [T, string][])
    .map(([valor, texto]) => ({ valor, texto }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
