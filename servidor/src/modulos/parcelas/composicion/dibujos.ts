import { AnularDibujo, MostrarDibujoEnElPlano } from '../aplicacion/casos-uso/dibujos/cambiar-dibujo.js';
import { ListarDibujos } from '../aplicacion/casos-uso/dibujos/listar-dibujos.js';
import { ObtenerPlano } from '../aplicacion/casos-uso/dibujos/obtener-plano.js';
import { RegistrarDibujo } from '../aplicacion/casos-uso/dibujos/registrar-dibujo.js';
import type { DependenciasDeParcelas } from '../aplicacion/casos-uso/parcelas/dependencias-de-parcelas.js';
import { DibujosControlador } from '../http/dibujos.controlador.js';
import { rutasDibujos } from '../http/dibujos.rutas.js';

export function rutasDeDibujos(dependencias: DependenciasDeParcelas) {
  return rutasDibujos(
    new DibujosControlador({
      listar: new ListarDibujos(dependencias),
      registrar: new RegistrarDibujo(dependencias),
      mostrarEnElPlano: new MostrarDibujoEnElPlano(dependencias),
      anular: new AnularDibujo(dependencias),
      plano: new ObtenerPlano(dependencias),
    }),
  );
}
