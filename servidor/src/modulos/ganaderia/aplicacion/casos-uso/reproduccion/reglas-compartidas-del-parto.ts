import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoDuplicado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Animal } from '../../../dominio/animal.js';
import { proponerCategoria } from '../../../dominio/categoria-propuesta.js';
import { ServicioNoCorresponde } from '../../../dominio/errores-de-reproduccion.js';
import { parametroDeEspecie } from '../../../dominio/parametros-de-especie.js';
import { cuentaComoParto, partoMuyCercano } from '../../../dominio/reglas-del-parto.js';
import type { AvisoDeParto } from '../../dto/reproduccion.dto.js';
import type { TipoDeParto } from '../../../dominio/parto.js';
import { umbralesDeLaEspecie } from '../animales/referencias-del-animal.js';
import { servicioExistente, type DependenciasDeReproduccion } from './dependencias-de-reproduccion.js';

/** La hembra ya tiene un parto vigente ese día (HTTP 409). */
export class PartoYaRegistrado extends RecursoDuplicado {
  override readonly codigo: string = 'parto_ya_registrado';
}

/**
 * El servicio ligado al parto debe ser de la madre y no posterior; devuelve sus datos (de ahí sale el padre).
 * @throws RecursoNoEncontrado o ServicioNoCorresponde.
 */
export async function servicioDelParto(
  { servicios }: Pick<DependenciasDeReproduccion, 'servicios'>,
  { servicioId, madreId, fecha }: { servicioId: string | null; madreId: string; fecha: string },
) {
  if (servicioId === null) return null;
  const servicio = (await servicioExistente(servicios, servicioId)).instantanea();
  if (servicio.hembraId !== madreId || servicio.fecha > fecha)
    throw new ServicioNoCorresponde('El servicio es de otra hembra o es posterior al parto.');
  return servicio;
}

/**
 * Un solo parto vigente por día; uno muy cercano a otro solo se avisa (puede ser un error del anterior).
 * @throws PartoYaRegistrado
 */
export async function revisarContraLosPartosPrevios(
  { partos, configuracion }: Pick<DependenciasDeReproduccion, 'partos' | 'configuracion'>,
  operador: Operador,
  { madre, fecha, tipo }: { madre: Animal; fecha: string; tipo: TipoDeParto },
): Promise<AvisoDeParto[]> {
  const previos = await partos.vigentesDeLaMadre(madre.id.valor);
  if (previos.some((previo) => previo.fecha === fecha))
    throw new PartoYaRegistrado('La hembra ya tiene un parto registrado ese día.');
  const { especie } = madre.instantanea();
  const configurado = await configuracion.parametro(operador, 'diasMinimosEntrePartos');
  const minimo = parametroDeEspecie('diasMinimosEntrePartos', especie, configurado);
  const cercano = partoMuyCercano(previos, { fecha, tipo }, minimo);
  if (cercano === null) return [];
  const mensaje = `La hembra tiene otro parto el ${cercano}, a menos de ${minimo} días: revise que no sea un error de captura.`;
  return [{ codigo: 'parto_muy_seguido', mensaje }];
}

/**
 * La primera vez que pare, el dominio propone `vaca` o `cerda`; no la cambia: el usuario confirma. Un aborto no es un
 * parto: no propone nada, ni siquiera por la edad.
 */
export async function categoriaPropuestaDeLaMadre(
  { partos, configuracion, reloj }: Pick<DependenciasDeReproduccion, 'partos' | 'configuracion' | 'reloj'>,
  operador: Operador,
  { madre, tipo }: { madre: Animal; tipo: TipoDeParto },
): Promise<string | null> {
  if (!cuentaComoParto(tipo)) return null;
  const { id, ...datos } = madre.instantanea();
  const vigentes = await partos.vigentesDeLaMadre(id.valor);
  const umbrales = await umbralesDeLaEspecie(configuracion, operador, datos.especie);
  const paridos = vigentes.filter((p) => cuentaComoParto(p.tipo)).length;
  const hoy = await reloj.hoy(operador);
  return proponerCategoria({ ...datos, categoriaActual: datos.categoria, partos: paridos, hoy }, umbrales);
}
