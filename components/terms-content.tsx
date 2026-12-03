// Términos y condiciones de uso (versión del documento oficial del proyecto)
export const TERMS_PDF_URL = '/terminos-y-condiciones.pdf'

export function TermsContent() {
  return (
    <div className="terms-content">
      <h2>Términos y condiciones de uso</h2>
      <p className="terms-subtitle">Sistema de gestión de objetos perdidos y encontrados del Departamento de Sistemas y Computación, Instituto Tecnológico de Pachuca</p>
      <p>Al registrarte y usar esta plataforma aceptas los siguientes términos y condiciones. Te invitamos a leerlos con atención; si tienes alguna duda, con gusto te atenderemos en el Departamento.</p>

      <h3>1. Sobre la plataforma</h3>
      <ul>
        <li>Sirve para reportar, buscar y recuperar objetos perdidos o encontrados dentro del Departamento de Sistemas y Computación del ITP.</li>
        <li>Es un servicio institucional y gratuito. No se realizan cobros ni pagos dentro de la plataforma.</li>
        <li>Se usa desde el navegador de una computadora o de un celular; no requiere instalar ninguna aplicación.</li>
        <li>Actualmente se encuentra en prueba piloto, por lo que algunas funciones pueden cambiar.</li>
      </ul>

      <h3>2. Quién puede usarla</h3>
      <ul>
        <li>Estudiantes y personal del Departamento, quienes ingresan con su matrícula y su correo institucional.</li>
        <li>Los estudiantes pueden reportar objetos, buscarlos en el catálogo, solicitar su recuperación y consultar el estado de sus casos.</li>
        <li>Los administradores revisan y validan reportes, deciden sobre las solicitudes y cierran los casos.</li>
        <li>Cada cuenta es personal, por lo que te recomendamos no compartir tu contraseña. Por seguridad, la sesión se cierra automáticamente después de 15 minutos sin actividad.</li>
      </ul>

      <h3>3. Verificación de identidad</h3>
      <p>Para crear tu cuenta, el último paso es subir una foto de tu credencial institucional del ITP. Esto permite que solo personas de la comunidad del Tecnológico usen la plataforma y ayuda a mantenerla segura para todos.</p>
      <ul>
        <li><strong>Qué debes subir:</strong> una foto de tu credencial institucional vigente, en formato JPG o PNG, donde se lean con claridad tu nombre, tu fotografía y tu número de control.</li>
        <li><strong>Quién la revisa:</strong> un administrador confirma que los datos coinciden con tu cuenta. Si la imagen no es legible o los datos no coinciden, se te podrá pedir que la subas de nuevo.</li>
        <li><strong>Para qué se usa:</strong> solo para confirmar que perteneces a la comunidad del ITP y para aclarar cualquier problema con tu cuenta, tus reportes o tus solicitudes, por ejemplo cuando dos personas reclaman el mismo objeto.</li>
        <li><strong>Quién la puede ver:</strong> únicamente los administradores. Tu credencial no se muestra a otros estudiantes ni se publica en el catálogo.</li>
        <li><strong>Tu compromiso:</strong> la credencial debe ser tuya y estar vigente. Por la seguridad de todos, no es posible aceptar identificaciones de otra persona, alteradas o falsas; en esos casos la cuenta podría suspenderse.</li>
      </ul>
      <p>La verificación en línea no sustituye la entrega en persona: para recoger un objeto también deberás presentar tu identificación en el punto de entrega del Departamento.</p>

      <h3>4. Cómo se usa</h3>
      <ol>
        <li><strong>Reportar:</strong> llena los campos obligatorios (descripción, categoría, fecha y lugar) y agrega una foto del objeto en formato JPG o PNG de hasta 2 MB. Al enviarlo recibirás un número de referencia.</li>
        <li><strong>Publicación:</strong> el reporte aparece en el catálogo solo después de que un administrador lo valida. Si la descripción es muy general, se te podrán pedir más datos.</li>
        <li><strong>Solicitar:</strong> si encuentras tu objeto, solicita su recuperación describiendo detalles que solo el dueño conocería, como marca, color o contenido.</li>
        <li><strong>Seguimiento:</strong> tu solicitud pasará por los estados En revisión, Identificado, Entregado, Finalizado o Rechazado. Los avisos se consultan dentro de la plataforma.</li>
        <li><strong>Entrega:</strong> el objeto se recoge en persona en el punto de entrega del Departamento, presentando identificación.</li>
      </ol>

      <h3>5. Convivencia y buen uso</h3>
      <p>Para mantener un ambiente de respeto y confianza, te pedimos proporcionar información real, reclamar únicamente los objetos que te pertenecen y tratar con amabilidad a los demás usuarios y al personal. Asimismo, te pedimos evitar:</p>
      <ul>
        <li>Realizar reportes falsos o reclamar objetos que no son tuyos.</li>
        <li>Incluir en los reportes de objetos fotos de personas, documentos con datos personales o contenido que pueda resultar ofensivo.</li>
        <li>Ingresar a cuentas, solicitudes o páginas que no te corresponden.</li>
        <li>Subir archivos que puedan dañar el sistema o intentar evadir sus controles.</li>
        <li>Utilizar la plataforma con un propósito distinto a la búsqueda y recuperación de objetos.</li>
      </ul>

      <h3>6. Privacidad y seguridad</h3>
      <ul>
        <li>Solo se solicitan los datos necesarios: matrícula, correo institucional, foto de la credencial e información del objeto.</li>
        <li>Los datos se tratan conforme a la Ley General de Protección de Datos Personales en Posesión de Sujetos Obligados y no se comparten con terceros.</li>
        <li>Los demás usuarios solo ven los objetos ya validados. Tus solicitudes, los detalles que describes y tu credencial solo los consultan tú y los administradores.</li>
        <li>La conexión es cifrada, las contraseñas se guardan protegidas y cada rol accede únicamente a sus propias funciones.</li>
        <li>Se lleva un registro de los cambios de estado y se realizan respaldos periódicos de la información.</li>
        <li>El aviso de privacidad completo y el plazo de conservación de los datos se definirán con el área responsable del ITP.</li>
      </ul>

      <h3>7. Responsabilidades y límites</h3>
      <ul>
        <li>La plataforma facilita la localización de objetos, aunque no es posible garantizar que todos sean encontrados.</li>
        <li>Los objetos se resguardan físicamente en el Departamento y no en la plataforma.</li>
        <li>El servicio solo cubre objetos extraviados o encontrados dentro del ITP.</li>
        <li>El servicio puede interrumpirse por mantenimiento o fallas. En ese caso, puedes acudir directamente al Departamento.</li>
      </ul>

      <h3>8. Cuidado de la comunidad</h3>
      <p>Cuando no se respeten estos términos, el administrador podrá rechazar o retirar reportes y solicitudes, o suspender temporalmente la cuenta, siempre con el fin de proteger a la comunidad. Las situaciones de mayor gravedad se canalizarán al Departamento para su atención conforme al reglamento del ITP.</p>

      <h3>9. Cambios y contacto</h3>
      <p>Estos términos pueden actualizarse; cualquier cambio se avisará dentro de la plataforma. Para dudas, aclaraciones o sugerencias, acude al Departamento de Sistemas y Computación del ITP, donde con gusto te atenderemos. Gracias por ayudar a que cada objeto regrese a su dueño.</p>
    </div>
  )
}
