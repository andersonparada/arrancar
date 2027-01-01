import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularMargenDeMerma } from '../aplicacion/casos-uso/mermas/anular-margen.js';
import { AbrirDictamen, SubirDictamen } from '../aplicacion/casos-uso/mermas/archivo-de-dictamen.js';
import { ListarMargenesDeMerma } from '../aplicacion/casos-uso/mermas/consultar-margenes.js';
import { CalculadorDeMerma } from '../aplicacion/casos-uso/mermas/calculador-de-merma.js';
import type { DependenciasDeMermas } from '../aplicacion/casos-uso/mermas/dependencias-de-mermas.js';
import { RegistrarMargenDeMerma } from '../aplicacion/casos-uso/mermas/registrar-margen.js';
import { MermasControlador } from '../http/mermas.controlador.js';
import { rutasMermas } from '../http/mermas.rutas.js';
import { CalculosDeMermaDrizzle } from '../infraestructura/persistencia/calculos-de-merma.drizzle.js';
import { ArchivosDeDictamenDrizzle } from '../infraestructura/persistencia/archivos-de-dictamen.drizzle.js';
import { MargenesDeMermaDrizzle } from '../infraestructura/persistencia/margenes-de-merma.drizzle.js';
import { RegimenesDeLaEmpresaDrizzle } from '../infraestructura/persistencia/regimenes-de-la-empresa.drizzle.js';
import { UmbralDelAvisoDeMermaEnConfiguracion } from '../infraestructura/umbral-del-aviso-de-merma-en-configuracion.js';

function dependenciasDeMermas(): DependenciasDeMermas {
  const compartidas = dependenciasCompartidas();
  const margenes = new MargenesDeMermaDrizzle();
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    reloj: compartidas.reloj,
    documentos: compartidas.documentos,
    margenes,
    consultasDeMargenes: margenes,
    archivos: new ArchivosDeDictamenDrizzle(),
    regimenes: new RegimenesDeLaEmpresaDrizzle(),
    umbralDelAviso: new UmbralDelAvisoDeMermaEnConfiguracion(),
  };
}

export const calculadorDeMerma = (): CalculadorDeMerma =>
  new CalculadorDeMerma(new CalculosDeMermaDrizzle(), new RegimenesDeLaEmpresaDrizzle());

/** Raíz de composición de los porcentajes de merma normal (INV-MERMA). */
export function rutasDeMermas() {
  const dependencias = dependenciasDeMermas();
  return rutasMermas(
    new MermasControlador({
      registrar: new RegistrarMargenDeMerma(dependencias),
      anular: new AnularMargenDeMerma(dependencias),
      listar: new ListarMargenesDeMerma(dependencias),
      subirDictamen: new SubirDictamen(dependencias),
      abrirDictamen: new AbrirDictamen(dependencias),
    }),
  );
}
