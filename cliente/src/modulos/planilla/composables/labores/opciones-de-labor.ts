import type {
  ActividadDeLabor,
  CantidadPropuesta,
  DestinoDeLabor,
  FormaDePagoDeLabor,
} from '../../servicios/labores.tipos';

export const NOMBRES_DE_FORMA: Record<FormaDePagoDeLabor, string> = {
  dia: 'Por día',
  hora: 'Por hora',
  destajo: 'A destajo',
};

export const NOMBRES_DE_DESTINO: Record<DestinoDeLabor, string> = {
  administracion: 'Administración',
  produccion: 'Producción',
  comun_del_campo: 'Trabajo común del campo',
  ventas: 'Ventas',
};

export const NOMBRES_DE_ACTIVIDAD: Record<ActividadDeLabor, string> = {
  agricola: 'Agrícola',
  exportadora_maquila: 'Exportadora o de maquila',
  no_agricola: 'No agrícola',
};

export const NOMBRES_DE_CANTIDAD: Record<CantidadPropuesta, string> = {
  por_persona: 'Cada uno lo suyo',
  total_del_grupo: 'Total del grupo',
};

/** «Trabajo común del campo» es de las siembras: solo se ofrece cuando la empresa las lleva. */
export function opcionesDeDestino(conCampo: boolean): { valor: DestinoDeLabor | null; texto: string }[] {
  const destinos = Object.entries(NOMBRES_DE_DESTINO) as [DestinoDeLabor, string][];
  const visibles = destinos.filter(([valor]) => conCampo || valor !== 'comun_del_campo');
  return [{ valor: null, texto: 'El de la persona' }, ...visibles.map(([valor, texto]) => ({ valor, texto }))];
}
