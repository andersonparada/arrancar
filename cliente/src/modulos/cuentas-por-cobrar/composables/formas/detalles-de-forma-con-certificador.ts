/** Lo que dice la tarjeta de una forma con factura electrónica. Sin Vue. */
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { ConexionParaLaForma, FormaConCertificador } from '../../servicios/formas-con-certificador.api';

export interface ReferenciasDeForma {
  conexiones: ConexionParaLaForma[];
  localidades: { id: string; nombre: string }[];
}

const cuantas = (todas: boolean, lista: string[], palabra: string) => (todas ? 'Todas' : `${lista.length} ${palabra}`);

export function detallesDeFormaConCertificador(
  forma: FormaConCertificador,
  { conexiones, localidades }: ReferenciasDeForma,
): DetalleDeRegistro[] {
  const conexion = conexiones.find((una) => una.id === forma.conexionId);
  const localidad = localidades.find((una) => una.id === forma.localidadId);
  return [
    { etiqueta: 'Documento', valor: forma.tipoDte },
    { etiqueta: 'Conexión', valor: conexion?.nombre ?? '—' },
    { etiqueta: 'Establecimiento', valor: localidad?.nombre ?? '—' },
    { etiqueta: 'Crédito', valor: forma.admiteCredito ? 'Sí' : 'No' },
    { etiqueta: 'Cajas', valor: cuantas(forma.aplicaATodasLasCajas, forma.cajas, 'elegidas') },
    { etiqueta: 'Usuarios', valor: cuantas(forma.aplicaATodosLosUsuarios, forma.usuarios, 'elegidos') },
  ];
}
