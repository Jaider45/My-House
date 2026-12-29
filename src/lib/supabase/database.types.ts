
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "academia_calificaciones": {
                  Row: {
                    "clave": string,"creada": string,"estrellas": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "clave": string,"creada"?: string,"estrellas": number,"user_id": string
                  }
                  Update: {
                    "clave"?: string,"creada"?: string,"estrellas"?: number,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"academia_inscripciones": {
                  Row: {
                    "creada": string,"taller_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creada"?: string,"taller_id": string,"user_id": string
                  }
                  Update: {
                    "creada"?: string,"taller_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "academia_inscripciones_taller_id_fkey"
      columns: ["taller_id"]
isOneToOne: false
      referencedRelation: "academia_talleres"
      referencedColumns: ["id"]
    }
                  ]
                },"academia_lecciones": {
                  Row: {
                    "bloques": NonNullable<Json>,"borrador": Json | null,"editada_por": string | null,"id": string,"minutos": number,"orden": number,"publicada": boolean,"ruta": string,"slug": string,"titulo": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bloques"?: NonNullable<Json>,"borrador"?: Json | null,"editada_por"?: string | null,"id"?: string,"minutos"?: number,"orden"?: number,"publicada"?: boolean,"ruta": string,"slug": string,"titulo": string,"updated_at"?: string
                  }
                  Update: {
                    "bloques"?: NonNullable<Json>,"borrador"?: Json | null,"editada_por"?: string | null,"id"?: string,"minutos"?: number,"orden"?: number,"publicada"?: boolean,"ruta"?: string,"slug"?: string,"titulo"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "academia_lecciones_ruta_fkey"
      columns: ["ruta"]
isOneToOne: false
      referencedRelation: "academia_rutas"
      referencedColumns: ["slug"]
    }
                  ]
                },"academia_recomendaciones": {
                  Row: {
                    "activa": boolean,"clics": number,"condicion": string,"created_at": string,"id": string,"leccion": string | null,"lugares": (string)[],"orden": number,"ruta": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activa"?: boolean,"clics"?: number,"condicion": string,"created_at"?: string,"id"?: string,"leccion"?: string | null,"lugares"?: (string)[],"orden"?: number,"ruta": string
                  }
                  Update: {
                    "activa"?: boolean,"clics"?: number,"condicion"?: string,"created_at"?: string,"id"?: string,"leccion"?: string | null,"lugares"?: (string)[],"orden"?: number,"ruta"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "academia_recomendaciones_ruta_fkey"
      columns: ["ruta"]
isOneToOne: false
      referencedRelation: "academia_rutas"
      referencedColumns: ["slug"]
    }
                  ]
                },"academia_rutas": {
                  Row: {
                    "color": string,"descripcion": string,"icono": string,"orden": number,"portada": string,"publicada": boolean,"slug": string,"tema": string,"titulo": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color"?: string,"descripcion"?: string,"icono"?: string,"orden"?: number,"portada"?: string,"publicada"?: boolean,"slug": string,"tema"?: string,"titulo": string,"updated_at"?: string
                  }
                  Update: {
                    "color"?: string,"descripcion"?: string,"icono"?: string,"orden"?: number,"portada"?: string,"publicada"?: boolean,"slug"?: string,"tema"?: string,"titulo"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"academia_talleres": {
                  Row: {
                    "created_at": string,"cupos": number,"descripcion": string,"enlace": string | null,"fecha": string,"id": string,"publicado": boolean,"titulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"cupos"?: number,"descripcion"?: string,"enlace"?: string | null,"fecha": string,"id"?: string,"publicado"?: boolean,"titulo": string
                  }
                  Update: {
                    "created_at"?: string,"cupos"?: number,"descripcion"?: string,"enlace"?: string | null,"fecha"?: string,"id"?: string,"publicado"?: boolean,"titulo"?: string
                  }
                  Relationships: [
                    
                  ]
                },"academia_vistas": {
                  Row: {
                    "clave": string,"creada": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "clave": string,"creada"?: string,"user_id": string
                  }
                  Update: {
                    "clave"?: string,"creada"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"accesos_soporte": {
                  Row: {
                    "estado": string,"horas": number,"household_id": string,"id": string,"motivo": string,"pedido_en": string,"respondido_en": string | null,"respondido_por": string | null,"staff_id": string,"staff_nombre": string,"vence": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "estado"?: string,"horas"?: number,"household_id": string,"id"?: string,"motivo": string,"pedido_en"?: string,"respondido_en"?: string | null,"respondido_por"?: string | null,"staff_id": string,"staff_nombre": string,"vence"?: string | null
                  }
                  Update: {
                    "estado"?: string,"horas"?: number,"household_id"?: string,"id"?: string,"motivo"?: string,"pedido_en"?: string,"respondido_en"?: string | null,"respondido_por"?: string | null,"staff_id"?: string,"staff_nombre"?: string,"vence"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "accesos_soporte_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"accounts": {
                  Row: {
                    "archivada": boolean,"created_at": string,"cupo": number | null,"dia_corte": number | null,"dia_pago": number | null,"entidad": string | null,"household_id": string,"id": string,"mapeo_csv": Json | null,"nombre": string,"saldo_inicial": number,"subtipo": string | null,"tipo": Database["public"]['Enums']["cuenta_tipo"],"titular_member_id": string | null,"ultimos4": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archivada"?: boolean,"created_at"?: string,"cupo"?: number | null,"dia_corte"?: number | null,"dia_pago"?: number | null,"entidad"?: string | null,"household_id": string,"id"?: string,"mapeo_csv"?: Json | null,"nombre": string,"saldo_inicial"?: number,"subtipo"?: string | null,"tipo": Database["public"]['Enums']["cuenta_tipo"],"titular_member_id"?: string | null,"ultimos4"?: string | null
                  }
                  Update: {
                    "archivada"?: boolean,"created_at"?: string,"cupo"?: number | null,"dia_corte"?: number | null,"dia_pago"?: number | null,"entidad"?: string | null,"household_id"?: string,"id"?: string,"mapeo_csv"?: Json | null,"nombre"?: string,"saldo_inicial"?: number,"subtipo"?: string | null,"tipo"?: Database["public"]['Enums']["cuenta_tipo"],"titular_member_id"?: string | null,"ultimos4"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "accounts_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "accounts_titular_member_id_household_id_fkey"
      columns: ["titular_member_id","household_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"aliados": {
                  Row: {
                    "beneficio": string,"created_at": string,"cupon": string | null,"estado": string,"id": string,"nombre": string,"notas": string | null,"tipo": string,"url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "beneficio"?: string,"created_at"?: string,"cupon"?: string | null,"estado"?: string,"id"?: string,"nombre": string,"notas"?: string | null,"tipo"?: string,"url"?: string | null
                  }
                  Update: {
                    "beneficio"?: string,"created_at"?: string,"cupon"?: string | null,"estado"?: string,"id"?: string,"nombre"?: string,"notas"?: string | null,"tipo"?: string,"url"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"archivos": {
                  Row: {
                    "bytes": number,"creado": string,"estado": string,"household_id": string,"id": string,"mime": string,"nombre": string | null,"origen": string,"ruta": string,"subido_por": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "bytes": number,"creado"?: string,"estado"?: string,"household_id": string,"id"?: string,"mime": string,"nombre"?: string | null,"origen": string,"ruta": string,"subido_por"?: string | null
                  }
                  Update: {
                    "bytes"?: number,"creado"?: string,"estado"?: string,"household_id"?: string,"id"?: string,"mime"?: string,"nombre"?: string | null,"origen"?: string,"ruta"?: string,"subido_por"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "archivos_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"assistant_messages": {
                  Row: {
                    "autor": string,"created_at": string,"created_by": string | null,"household_id": string,"id": string,"receipt_ids": (string)[],"texto": string
                  }
                  ComputedFields: never
                  Insert: {
                    "autor": string,"created_at"?: string,"created_by"?: string | null,"household_id": string,"id"?: string,"receipt_ids"?: (string)[],"texto"?: string
                  }
                  Update: {
                    "autor"?: string,"created_at"?: string,"created_by"?: string | null,"household_id"?: string,"id"?: string,"receipt_ids"?: (string)[],"texto"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assistant_messages_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"attachments": {
                  Row: {
                    "archivo_path": string,"created_at": string,"household_id": string,"id": string,"tipo": Database["public"]['Enums']["adjunto_tipo"],"transaction_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archivo_path": string,"created_at"?: string,"household_id": string,"id"?: string,"tipo": Database["public"]['Enums']["adjunto_tipo"],"transaction_id": string
                  }
                  Update: {
                    "archivo_path"?: string,"created_at"?: string,"household_id"?: string,"id"?: string,"tipo"?: Database["public"]['Enums']["adjunto_tipo"],"transaction_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attachments_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attachments_transaction_id_household_id_fkey"
      columns: ["transaction_id","household_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"auditoria": {
                  Row: {
                    "accion": string,"agente": string | null,"creada": string,"detalle": NonNullable<Json>,"id": number,"ip": string | null,"objeto_id": string | null,"objeto_nombre": string | null,"objeto_tipo": string | null,"quien": string | null,"quien_nombre": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accion": string,"agente"?: string | null,"creada"?: string,"detalle"?: NonNullable<Json>,"id"?: never,"ip"?: string | null,"objeto_id"?: string | null,"objeto_nombre"?: string | null,"objeto_tipo"?: string | null,"quien"?: string | null,"quien_nombre": string
                  }
                  Update: {
                    "accion"?: string,"agente"?: string | null,"creada"?: string,"detalle"?: NonNullable<Json>,"id"?: never,"ip"?: string | null,"objeto_id"?: string | null,"objeto_nombre"?: string | null,"objeto_tipo"?: string | null,"quien"?: string | null,"quien_nombre"?: string
                  }
                  Relationships: [
                    
                  ]
                },"avisos_enviados": {
                  Row: {
                    "clave": string,"created_at": string,"destinatarios": number,"household_id": string,"tipo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "clave": string,"created_at"?: string,"destinatarios"?: number,"household_id": string,"tipo": string
                  }
                  Update: {
                    "clave"?: string,"created_at"?: string,"destinatarios"?: number,"household_id"?: string,"tipo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "avisos_enviados_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"avisos_equipo_enviados": {
                  Row: {
                    "clave": string,"creado": string
                  }
                  ComputedFields: never
                  Insert: {
                    "clave": string,"creado"?: string
                  }
                  Update: {
                    "clave"?: string,"creado"?: string
                  }
                  Relationships: [
                    
                  ]
                },"budgets_goals": {
                  Row: {
                    "ahorrado_inicial": number,"aporte_mensual": number | null,"category_id": string | null,"created_at": string,"es_emergencia": boolean,"fecha_objetivo": string | null,"household_id": string,"icono": string | null,"id": string,"mes": string | null,"monto": number,"nombre": string | null,"periodo": Database["public"]['Enums']["periodo"],"tipo": Database["public"]['Enums']["meta_tipo"]
                  }
                  ComputedFields: never
                  Insert: {
                    "ahorrado_inicial"?: number,"aporte_mensual"?: number | null,"category_id"?: string | null,"created_at"?: string,"es_emergencia"?: boolean,"fecha_objetivo"?: string | null,"household_id": string,"icono"?: string | null,"id"?: string,"mes"?: string | null,"monto": number,"nombre"?: string | null,"periodo": Database["public"]['Enums']["periodo"],"tipo": Database["public"]['Enums']["meta_tipo"]
                  }
                  Update: {
                    "ahorrado_inicial"?: number,"aporte_mensual"?: number | null,"category_id"?: string | null,"created_at"?: string,"es_emergencia"?: boolean,"fecha_objetivo"?: string | null,"household_id"?: string,"icono"?: string | null,"id"?: string,"mes"?: string | null,"monto"?: number,"nombre"?: string | null,"periodo"?: Database["public"]['Enums']["periodo"],"tipo"?: Database["public"]['Enums']["meta_tipo"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "budgets_goals_category_id_household_id_fkey"
      columns: ["category_id","household_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "budgets_goals_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"calendario_tributario": {
                  Row: {
                    "anio_gravable": number,"digitos": number,"fecha": string,"pais": string
                  }
                  ComputedFields: never
                  Insert: {
                    "anio_gravable": number,"digitos": number,"fecha": string,"pais": string
                  }
                  Update: {
                    "anio_gravable"?: number,"digitos"?: number,"fecha"?: string,"pais"?: string
                  }
                  Relationships: [
                    
                  ]
                },"campanas": {
                  Row: {
                    "alcance": number,"asunto": string,"asunto_b": string | null,"bloques": Json | null,"boton_texto": string | null,"boton_url": string | null,"canal": string,"creada_nombre": string,"creada_por": string | null,"created_at": string,"cuerpo": string,"cursor_hogar": string | null,"enviada_en": string | null,"enviados": number,"estado": string,"id": string,"intentos": number,"nombre": string,"plantilla_whatsapp": string | null,"programada_para": string | null,"prueba_ab_pct": number,"segmento": string,"segmento_propio": string | null,"titulo": string,"transaccional": boolean,"vista_previa": string | null,"whatsapp_vars": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "alcance"?: number,"asunto": string,"asunto_b"?: string | null,"bloques"?: Json | null,"boton_texto"?: string | null,"boton_url"?: string | null,"canal"?: string,"creada_nombre"?: string,"creada_por"?: string | null,"created_at"?: string,"cuerpo": string,"cursor_hogar"?: string | null,"enviada_en"?: string | null,"enviados"?: number,"estado"?: string,"id"?: string,"intentos"?: number,"nombre": string,"plantilla_whatsapp"?: string | null,"programada_para"?: string | null,"prueba_ab_pct"?: number,"segmento": string,"segmento_propio"?: string | null,"titulo": string,"transaccional"?: boolean,"vista_previa"?: string | null,"whatsapp_vars"?: (string)[]
                  }
                  Update: {
                    "alcance"?: number,"asunto"?: string,"asunto_b"?: string | null,"bloques"?: Json | null,"boton_texto"?: string | null,"boton_url"?: string | null,"canal"?: string,"creada_nombre"?: string,"creada_por"?: string | null,"created_at"?: string,"cuerpo"?: string,"cursor_hogar"?: string | null,"enviada_en"?: string | null,"enviados"?: number,"estado"?: string,"id"?: string,"intentos"?: number,"nombre"?: string,"plantilla_whatsapp"?: string | null,"programada_para"?: string | null,"prueba_ab_pct"?: number,"segmento"?: string,"segmento_propio"?: string | null,"titulo"?: string,"transaccional"?: boolean,"vista_previa"?: string | null,"whatsapp_vars"?: (string)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "campanas_plantilla_whatsapp_fkey"
      columns: ["plantilla_whatsapp"]
isOneToOne: false
      referencedRelation: "plantillas_whatsapp"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "campanas_segmento_propio_fkey"
      columns: ["segmento_propio"]
isOneToOne: false
      referencedRelation: "segmentos"
      referencedColumns: ["id"]
    }
                  ]
                },"categorias_base": {
                  Row: {
                    "activa": boolean,"clase": Database["public"]['Enums']["categoria_clase"],"es_esencial": boolean,"etiqueta_dian": string | null,"excluir_de_costo_vida": boolean,"id": string,"nombre": string,"orden": number,"padre_id": string | null,"pais": string,"tipo": Database["public"]['Enums']["categoria_tipo"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activa"?: boolean,"clase"?: Database["public"]['Enums']["categoria_clase"],"es_esencial"?: boolean,"etiqueta_dian"?: string | null,"excluir_de_costo_vida"?: boolean,"id"?: string,"nombre": string,"orden"?: number,"padre_id"?: string | null,"pais"?: string,"tipo"?: Database["public"]['Enums']["categoria_tipo"],"updated_at"?: string
                  }
                  Update: {
                    "activa"?: boolean,"clase"?: Database["public"]['Enums']["categoria_clase"],"es_esencial"?: boolean,"etiqueta_dian"?: string | null,"excluir_de_costo_vida"?: boolean,"id"?: string,"nombre"?: string,"orden"?: number,"padre_id"?: string | null,"pais"?: string,"tipo"?: Database["public"]['Enums']["categoria_tipo"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "categorias_base_padre_id_fkey"
      columns: ["padre_id"]
isOneToOne: false
      referencedRelation: "categorias_base"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "archivada": boolean,"clase": Database["public"]['Enums']["categoria_clase"],"created_at": string,"es_esencial": boolean,"excluir_de_costo_vida": boolean,"household_id": string,"id": string,"nombre": string,"padre_id": string | null,"tax_tag_id": string | null,"tipo": Database["public"]['Enums']["categoria_tipo"]
                  }
                  ComputedFields: never
                  Insert: {
                    "archivada"?: boolean,"clase"?: Database["public"]['Enums']["categoria_clase"],"created_at"?: string,"es_esencial"?: boolean,"excluir_de_costo_vida"?: boolean,"household_id": string,"id"?: string,"nombre": string,"padre_id"?: string | null,"tax_tag_id"?: string | null,"tipo"?: Database["public"]['Enums']["categoria_tipo"]
                  }
                  Update: {
                    "archivada"?: boolean,"clase"?: Database["public"]['Enums']["categoria_clase"],"created_at"?: string,"es_esencial"?: boolean,"excluir_de_costo_vida"?: boolean,"household_id"?: string,"id"?: string,"nombre"?: string,"padre_id"?: string | null,"tax_tag_id"?: string | null,"tipo"?: Database["public"]['Enums']["categoria_tipo"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "categories_padre_id_household_id_fkey"
      columns: ["padre_id","household_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "categories_tax_tag_id_fkey"
      columns: ["tax_tag_id"]
isOneToOne: false
      referencedRelation: "tax_tags"
      referencedColumns: ["id"]
    }
                  ]
                },"cobros": {
                  Row: {
                    "creado": string,"cupon": string | null,"descuento": number,"error": string | null,"estado": string,"factura_estado": string,"factura_numero": string | null,"factura_url": string | null,"household_id": string,"id": string,"intentos": number,"metodo": string | null,"metodo_detalle": string | null,"metodo_pago_id": string | null,"monto": number,"motivo": string,"pagado_en": string | null,"pasarela": string,"periodo": string,"periodo_vence": string | null,"plan": string,"precio": number,"reembolso_motivo": string | null,"referencia": string,"transaccion_id": string | null,"ultimo_intento": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "creado"?: string,"cupon"?: string | null,"descuento"?: number,"error"?: string | null,"estado"?: string,"factura_estado"?: string,"factura_numero"?: string | null,"factura_url"?: string | null,"household_id": string,"id"?: string,"intentos"?: number,"metodo"?: string | null,"metodo_detalle"?: string | null,"metodo_pago_id"?: string | null,"monto": number,"motivo": string,"pagado_en"?: string | null,"pasarela"?: string,"periodo": string,"periodo_vence"?: string | null,"plan": string,"precio": number,"reembolso_motivo"?: string | null,"referencia": string,"transaccion_id"?: string | null,"ultimo_intento"?: string | null
                  }
                  Update: {
                    "creado"?: string,"cupon"?: string | null,"descuento"?: number,"error"?: string | null,"estado"?: string,"factura_estado"?: string,"factura_numero"?: string | null,"factura_url"?: string | null,"household_id"?: string,"id"?: string,"intentos"?: number,"metodo"?: string | null,"metodo_detalle"?: string | null,"metodo_pago_id"?: string | null,"monto"?: number,"motivo"?: string,"pagado_en"?: string | null,"pasarela"?: string,"periodo"?: string,"periodo_vence"?: string | null,"plan"?: string,"precio"?: number,"reembolso_motivo"?: string | null,"referencia"?: string,"transaccion_id"?: string | null,"ultimo_intento"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "cobros_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cobros_metodo_pago_id_fkey"
      columns: ["metodo_pago_id"]
isOneToOne: false
      referencedRelation: "metodos_pago"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cobros_plan_fkey"
      columns: ["plan"]
isOneToOne: false
      referencedRelation: "planes"
      referencedColumns: ["codigo"]
    }
                  ]
                },"codigos_respaldo": {
                  Row: {
                    "creado": string,"hash": string,"id": number,"usado": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado"?: string,"hash": string,"id"?: never,"usado"?: string | null,"user_id": string
                  }
                  Update: {
                    "creado"?: string,"hash"?: string,"id"?: never,"usado"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"codigos_whatsapp": {
                  Row: {
                    "expira": string,"hash": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "expira": string,"hash": string,"user_id": string
                  }
                  Update: {
                    "expira"?: string,"hash"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"comisiones": {
                  Row: {
                    "base": number,"created_at": string,"estado": string,"firma": string,"hogares": number,"id": string,"mes": string,"monto": number,"pagada_en": string | null,"pct": number
                  }
                  ComputedFields: never
                  Insert: {
                    "base"?: number,"created_at"?: string,"estado"?: string,"firma": string,"hogares"?: number,"id"?: string,"mes": string,"monto"?: number,"pagada_en"?: string | null,"pct": number
                  }
                  Update: {
                    "base"?: number,"created_at"?: string,"estado"?: string,"firma"?: string,"hogares"?: number,"id"?: string,"mes"?: string,"monto"?: number,"pagada_en"?: string | null,"pct"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "comisiones_firma_fkey"
      columns: ["firma"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"conector_registro": {
                  Row: {
                    "created_at": string,"herramienta": string,"household_id": string,"id": number,"resumen": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"herramienta": string,"household_id": string,"id"?: never,"resumen": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"herramienta"?: string,"household_id"?: string,"id"?: never,"resumen"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conector_registro_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"consentimientos": {
                  Row: {
                    "aceptado": boolean,"agente": string | null,"created_at": string,"id": number,"ip": string | null,"origen": string,"tipo": string,"user_id": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aceptado": boolean,"agente"?: string | null,"created_at"?: string,"id"?: never,"ip"?: string | null,"origen": string,"tipo": string,"user_id": string,"version": string
                  }
                  Update: {
                    "aceptado"?: boolean,"agente"?: string | null,"created_at"?: string,"id"?: never,"ip"?: string | null,"origen"?: string,"tipo"?: string,"user_id"?: string,"version"?: string
                  }
                  Relationships: [
                    
                  ]
                },"contactos": {
                  Row: {
                    "recordatorio_hora": number | null,"telefono": string | null,"telefono_verificado": string | null,"updated_at": string,"user_id": string,"whatsapp": boolean,"whatsapp_desde": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "recordatorio_hora"?: number | null,"telefono"?: string | null,"telefono_verificado"?: string | null,"updated_at"?: string,"user_id"?: string,"whatsapp"?: boolean,"whatsapp_desde"?: string | null
                  }
                  Update: {
                    "recordatorio_hora"?: number | null,"telefono"?: string | null,"telefono_verificado"?: string | null,"updated_at"?: string,"user_id"?: string,"whatsapp"?: boolean,"whatsapp_desde"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"correos_enviados": {
                  Row: {
                    "actualizado": string,"asunto": string,"creado": string,"estado": string,"etiqueta": string,"id": number,"para": string,"resend_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado"?: string,"asunto"?: string,"creado"?: string,"estado"?: string,"etiqueta"?: string,"id"?: never,"para"?: string,"resend_id"?: string | null
                  }
                  Update: {
                    "actualizado"?: string,"asunto"?: string,"creado"?: string,"estado"?: string,"etiqueta"?: string,"id"?: never,"para"?: string,"resend_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"cupones": {
                  Row: {
                    "activo": boolean,"codigo": string,"created_at": string,"descripcion": string,"desde": string,"hasta": string | null,"periodo": string | null,"periodos": number | null,"planes": (string)[],"tipo": string,"usos": number,"usos_max": number | null,"valor": number
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"codigo": string,"created_at"?: string,"descripcion"?: string,"desde"?: string,"hasta"?: string | null,"periodo"?: string | null,"periodos"?: number | null,"planes"?: (string)[],"tipo": string,"usos"?: number,"usos_max"?: number | null,"valor": number
                  }
                  Update: {
                    "activo"?: boolean,"codigo"?: string,"created_at"?: string,"descripcion"?: string,"desde"?: string,"hasta"?: string | null,"periodo"?: string | null,"periodos"?: number | null,"planes"?: (string)[],"tipo"?: string,"usos"?: number,"usos_max"?: number | null,"valor"?: number
                  }
                  Relationships: [
                    
                  ]
                },"cupones_usos": {
                  Row: {
                    "cobro_id": string | null,"creado": string,"cupon": string,"household_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cobro_id"?: string | null,"creado"?: string,"cupon": string,"household_id": string
                  }
                  Update: {
                    "cobro_id"?: string | null,"creado"?: string,"cupon"?: string,"household_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "cupones_usos_cobro_id_fkey"
      columns: ["cobro_id"]
isOneToOne: false
      referencedRelation: "cobros"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cupones_usos_cupon_fkey"
      columns: ["cupon"]
isOneToOne: false
      referencedRelation: "cupones"
      referencedColumns: ["codigo"]
    },{
      foreignKeyName: "cupones_usos_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"debts": {
                  Row: {
                    "archivada": boolean,"created_at": string,"cuota": number | null,"cuotas_total": number | null,"detalle": string | null,"dia_pago": number | null,"fecha_limite": string | null,"household_id": string,"id": string,"member_id": string | null,"monto": number,"nombre": string,"pagado_inicial": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archivada"?: boolean,"created_at"?: string,"cuota"?: number | null,"cuotas_total"?: number | null,"detalle"?: string | null,"dia_pago"?: number | null,"fecha_limite"?: string | null,"household_id": string,"id"?: string,"member_id"?: string | null,"monto": number,"nombre": string,"pagado_inicial"?: number
                  }
                  Update: {
                    "archivada"?: boolean,"created_at"?: string,"cuota"?: number | null,"cuotas_total"?: number | null,"detalle"?: string | null,"dia_pago"?: number | null,"fecha_limite"?: string | null,"household_id"?: string,"id"?: string,"member_id"?: string | null,"monto"?: number,"nombre"?: string,"pagado_inicial"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "debts_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debts_member_id_household_id_fkey"
      columns: ["member_id","household_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"documento_revisiones": {
                  Row: {
                    "correo": string,"enviado_en": string,"token_hash": string,"vence": string,"version_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "correo": string,"enviado_en"?: string,"token_hash": string,"vence": string,"version_id": string
                  }
                  Update: {
                    "correo"?: string,"enviado_en"?: string,"token_hash"?: string,"vence"?: string,"version_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "documento_revisiones_version_id_fkey"
      columns: ["version_id"]
isOneToOne: true
      referencedRelation: "documento_versiones"
      referencedColumns: ["id"]
    }
                  ]
                },"documento_versiones": {
                  Row: {
                    "avisar_correo": boolean,"aviso_enviado_en": string | null,"contenido": string,"documento": string,"editado_nombre": string | null,"estado": string,"id": string,"pedir_aceptacion": boolean,"publicada_en": string | null,"publicada_por": string | null,"resumen": string,"revisado_en": string | null,"revisado_por": string | null,"revision_nota": string | null,"updated_at": string,"version": string,"vigente_desde": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "avisar_correo"?: boolean,"aviso_enviado_en"?: string | null,"contenido"?: string,"documento": string,"editado_nombre"?: string | null,"estado"?: string,"id"?: string,"pedir_aceptacion"?: boolean,"publicada_en"?: string | null,"publicada_por"?: string | null,"resumen"?: string,"revisado_en"?: string | null,"revisado_por"?: string | null,"revision_nota"?: string | null,"updated_at"?: string,"version": string,"vigente_desde"?: string | null
                  }
                  Update: {
                    "avisar_correo"?: boolean,"aviso_enviado_en"?: string | null,"contenido"?: string,"documento"?: string,"editado_nombre"?: string | null,"estado"?: string,"id"?: string,"pedir_aceptacion"?: boolean,"publicada_en"?: string | null,"publicada_por"?: string | null,"resumen"?: string,"revisado_en"?: string | null,"revisado_por"?: string | null,"revision_nota"?: string | null,"updated_at"?: string,"version"?: string,"vigente_desde"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "documento_versiones_documento_fkey"
      columns: ["documento"]
isOneToOne: false
      referencedRelation: "documentos_legales"
      referencedColumns: ["clave"]
    }
                  ]
                },"documentos_legales": {
                  Row: {
                    "clave": string,"consentimiento": string | null,"created_at": string,"nombre": string,"obligatorio": boolean,"orden": number
                  }
                  ComputedFields: never
                  Insert: {
                    "clave": string,"consentimiento"?: string | null,"created_at"?: string,"nombre": string,"obligatorio"?: boolean,"orden"?: number
                  }
                  Update: {
                    "clave"?: string,"consentimiento"?: string | null,"created_at"?: string,"nombre"?: string,"obligatorio"?: boolean,"orden"?: number
                  }
                  Relationships: [
                    
                  ]
                },"enlaces": {
                  Row: {
                    "activo": boolean,"categoria": string,"created_at": string,"fuente": string,"id": string,"lugar": string,"orden": number,"titulo": string,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"categoria"?: string,"created_at"?: string,"fuente"?: string,"id"?: string,"lugar": string,"orden"?: number,"titulo": string,"url": string
                  }
                  Update: {
                    "activo"?: boolean,"categoria"?: string,"created_at"?: string,"fuente"?: string,"id"?: string,"lugar"?: string,"orden"?: number,"titulo"?: string,"url"?: string
                  }
                  Relationships: [
                    
                  ]
                },"enlaces_clics": {
                  Row: {
                    "creado": string,"enlace_id": string,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "creado"?: string,"enlace_id": string,"id"?: never
                  }
                  Update: {
                    "creado"?: string,"enlace_id"?: string,"id"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "enlaces_clics_enlace_id_fkey"
      columns: ["enlace_id"]
isOneToOne: false
      referencedRelation: "enlaces"
      referencedColumns: ["id"]
    }
                  ]
                },"eventos": {
                  Row: {
                    "creado": string,"household_id": string,"id": number,"tipo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado"?: string,"household_id": string,"id"?: never,"tipo": string
                  }
                  Update: {
                    "creado"?: string,"household_id"?: string,"id"?: never,"tipo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "eventos_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"eventos_pasarela": {
                  Row: {
                    "estado": string | null,"id": string,"pasarela": string,"payload": NonNullable<Json>,"recibido": string,"referencia": string | null,"resultado": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "estado"?: string | null,"id": string,"pasarela"?: string,"payload": NonNullable<Json>,"recibido"?: string,"referencia"?: string | null,"resultado"?: string | null
                  }
                  Update: {
                    "estado"?: string | null,"id"?: string,"pasarela"?: string,"payload"?: NonNullable<Json>,"recibido"?: string,"referencia"?: string | null,"resultado"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"formatos_extracto": {
                  Row: {
                    "activo": boolean,"banco": string,"encabezados": (string)[],"id": string,"mapeo": NonNullable<Json>,"pais": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"banco": string,"encabezados": (string)[],"id"?: string,"mapeo": NonNullable<Json>,"pais"?: string,"updated_at"?: string
                  }
                  Update: {
                    "activo"?: boolean,"banco"?: string,"encabezados"?: (string)[],"id"?: string,"mapeo"?: NonNullable<Json>,"pais"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"funciones": {
                  Row: {
                    "activa": boolean,"clave": string,"descripcion": string | null,"planes": (string)[],"porcentaje": number,"solo_equipo": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activa"?: boolean,"clave": string,"descripcion"?: string | null,"planes"?: (string)[],"porcentaje"?: number,"solo_equipo"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "activa"?: boolean,"clave"?: string,"descripcion"?: string | null,"planes"?: (string)[],"porcentaje"?: number,"solo_equipo"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"hogar_activo": {
                  Row: {
                    "household_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "household_id": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "household_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "hogar_activo_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"hogar_notas": {
                  Row: {
                    "autor": string | null,"autor_nombre": string,"creada": string,"household_id": string,"id": number,"texto": string
                  }
                  ComputedFields: never
                  Insert: {
                    "autor"?: string | null,"autor_nombre": string,"creada"?: string,"household_id": string,"id"?: never,"texto": string
                  }
                  Update: {
                    "autor"?: string | null,"autor_nombre"?: string,"creada"?: string,"household_id"?: string,"id"?: never,"texto"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "hogar_notas_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"households": {
                  Row: {
                    "canal": string | null,"ciudad": string | null,"config": NonNullable<Json>,"contador_verificado": boolean,"created_at": string,"estado": string,"id": string,"moneda": string,"nombre": string,"pais": string,"plan": string,"prueba_hasta": string | null,"prueba_usada": boolean,"ref_codigo": string | null,"referido_por": string | null,"suspendido_motivo": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "canal"?: string | null,"ciudad"?: string | null,"config"?: NonNullable<Json>,"contador_verificado"?: boolean,"created_at"?: string,"estado"?: string,"id"?: string,"moneda"?: string,"nombre": string,"pais"?: string,"plan"?: string,"prueba_hasta"?: string | null,"prueba_usada"?: boolean,"ref_codigo"?: string | null,"referido_por"?: string | null,"suspendido_motivo"?: string | null
                  }
                  Update: {
                    "canal"?: string | null,"ciudad"?: string | null,"config"?: NonNullable<Json>,"contador_verificado"?: boolean,"created_at"?: string,"estado"?: string,"id"?: string,"moneda"?: string,"nombre"?: string,"pais"?: string,"plan"?: string,"prueba_hasta"?: string | null,"prueba_usada"?: boolean,"ref_codigo"?: string | null,"referido_por"?: string | null,"suspendido_motivo"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "households_plan_fk"
      columns: ["plan"]
isOneToOne: false
      referencedRelation: "planes"
      referencedColumns: ["codigo"]
    },{
      foreignKeyName: "households_referido_por_fkey"
      columns: ["referido_por"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"ia_usos": {
                  Row: {
                    "costo_usd": number | null,"creado_en": string,"household_id": string,"id": number,"modelo": string | null,"ms": number | null,"tipo": string,"tokens_entrada": number | null,"tokens_salida": number | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "costo_usd"?: number | null,"creado_en"?: string,"household_id": string,"id"?: never,"modelo"?: string | null,"ms"?: number | null,"tipo": string,"tokens_entrada"?: number | null,"tokens_salida"?: number | null,"user_id"?: string | null
                  }
                  Update: {
                    "costo_usd"?: number | null,"creado_en"?: string,"household_id"?: string,"id"?: never,"modelo"?: string | null,"ms"?: number | null,"tipo"?: string,"tokens_entrada"?: number | null,"tokens_salida"?: number | null,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ia_usos_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"import_batches": {
                  Row: {
                    "account_id": string,"archivo_nombre": string,"archivo_ruta": string | null,"banco": string | null,"created_at": string,"created_by": string | null,"filas_duplicadas": number,"filas_importadas": number,"filas_invalidas": number,"filas_total": number,"household_id": string,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"archivo_nombre": string,"archivo_ruta"?: string | null,"banco"?: string | null,"created_at"?: string,"created_by"?: string | null,"filas_duplicadas": number,"filas_importadas": number,"filas_invalidas"?: number,"filas_total": number,"household_id": string,"id"?: string
                  }
                  Update: {
                    "account_id"?: string,"archivo_nombre"?: string,"archivo_ruta"?: string | null,"banco"?: string | null,"created_at"?: string,"created_by"?: string | null,"filas_duplicadas"?: number,"filas_importadas"?: number,"filas_invalidas"?: number,"filas_total"?: number,"household_id"?: string,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "import_batches_account_id_household_id_fkey"
      columns: ["account_id","household_id"]
isOneToOne: false
      referencedRelation: "account_balances"
      referencedColumns: ["account_id","household_id"]
    },{
      foreignKeyName: "import_batches_account_id_household_id_fkey"
      columns: ["account_id","household_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "import_batches_archivo_ruta_fkey"
      columns: ["archivo_ruta"]
isOneToOne: false
      referencedRelation: "archivos"
      referencedColumns: ["ruta"]
    },{
      foreignKeyName: "import_batches_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"import_uniones": {
                  Row: {
                    "created_at": string,"household_id": string,"lote_id": string,"previo": NonNullable<Json>,"transaction_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"household_id": string,"lote_id": string,"previo": NonNullable<Json>,"transaction_id": string
                  }
                  Update: {
                    "created_at"?: string,"household_id"?: string,"lote_id"?: string,"previo"?: NonNullable<Json>,"transaction_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "import_uniones_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "import_uniones_lote_id_household_id_fkey"
      columns: ["lote_id","household_id"]
isOneToOne: false
      referencedRelation: "import_batches"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "import_uniones_transaction_id_household_id_fkey"
      columns: ["transaction_id","household_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"integraciones": {
                  Row: {
                    "activa": boolean,"actualizada_en": string,"actualizada_por": string | null,"config": NonNullable<Json>,"proveedor": string,"secretos": NonNullable<Json>,"ultimo_evento": string | null,"verificacion": Json | null,"verificada_en": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activa"?: boolean,"actualizada_en"?: string,"actualizada_por"?: string | null,"config"?: NonNullable<Json>,"proveedor": string,"secretos"?: NonNullable<Json>,"ultimo_evento"?: string | null,"verificacion"?: Json | null,"verificada_en"?: string | null
                  }
                  Update: {
                    "activa"?: boolean,"actualizada_en"?: string,"actualizada_por"?: string | null,"config"?: NonNullable<Json>,"proveedor"?: string,"secretos"?: NonNullable<Json>,"ultimo_evento"?: string | null,"verificacion"?: Json | null,"verificada_en"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"intentos_ingreso": {
                  Row: {
                    "created_at": string,"huella": string,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"huella": string,"id"?: never
                  }
                  Update: {
                    "created_at"?: string,"huella"?: string,"id"?: never
                  }
                  Relationships: [
                    
                  ]
                },"intentos_respaldo": {
                  Row: {
                    "creado": string,"id": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado"?: string,"id"?: never,"user_id": string
                  }
                  Update: {
                    "creado"?: string,"id"?: never,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"intentos_whatsapp": {
                  Row: {
                    "momento": string,"telefono": string
                  }
                  ComputedFields: never
                  Insert: {
                    "momento"?: string,"telefono": string
                  }
                  Update: {
                    "momento"?: string,"telefono"?: string
                  }
                  Relationships: [
                    
                  ]
                },"inversion_canal": {
                  Row: {
                    "canal": string,"mes": string,"monto": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "canal": string,"mes": string,"monto": number,"updated_at"?: string
                  }
                  Update: {
                    "canal"?: string,"mes"?: string,"monto"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"invitations": {
                  Row: {
                    "aceptada_en": string | null,"creada_por": string | null,"created_at": string,"email": string | null,"expira_en": string,"household_id": string,"id": string,"rol": Database["public"]['Enums']["rol_miembro"],"telefono": string | null,"token": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aceptada_en"?: string | null,"creada_por"?: string | null,"created_at"?: string,"email"?: string | null,"expira_en"?: string,"household_id": string,"id"?: string,"rol"?: Database["public"]['Enums']["rol_miembro"],"telefono"?: string | null,"token"?: string
                  }
                  Update: {
                    "aceptada_en"?: string | null,"creada_por"?: string | null,"created_at"?: string,"email"?: string | null,"expira_en"?: string,"household_id"?: string,"id"?: string,"rol"?: Database["public"]['Enums']["rol_miembro"],"telefono"?: string | null,"token"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitations_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"members": {
                  Row: {
                    "a_cargo_de": string | null,"created_at": string,"dependiente_dian": boolean,"es_dependiente": boolean,"fecha_nacimiento": string | null,"household_id": string,"id": string,"nit_digitos": string | null,"nombre": string,"nota": string | null,"parentesco": string | null,"rol": Database["public"]['Enums']["rol_miembro"] | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "a_cargo_de"?: string | null,"created_at"?: string,"dependiente_dian"?: boolean,"es_dependiente"?: boolean,"fecha_nacimiento"?: string | null,"household_id": string,"id"?: string,"nit_digitos"?: string | null,"nombre": string,"nota"?: string | null,"parentesco"?: string | null,"rol"?: Database["public"]['Enums']["rol_miembro"] | null,"user_id"?: string | null
                  }
                  Update: {
                    "a_cargo_de"?: string | null,"created_at"?: string,"dependiente_dian"?: boolean,"es_dependiente"?: boolean,"fecha_nacimiento"?: string | null,"household_id"?: string,"id"?: string,"nit_digitos"?: string | null,"nombre"?: string,"nota"?: string | null,"parentesco"?: string | null,"rol"?: Database["public"]['Enums']["rol_miembro"] | null,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "members_a_cargo_de_household_id_fkey"
      columns: ["a_cargo_de","household_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "members_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"mensajes_entrantes": {
                  Row: {
                    "canal": string,"id_externo": string,"recibido": string
                  }
                  ComputedFields: never
                  Insert: {
                    "canal": string,"id_externo": string,"recibido"?: string
                  }
                  Update: {
                    "canal"?: string,"id_externo"?: string,"recibido"?: string
                  }
                  Relationships: [
                    
                  ]
                },"mensajes_whatsapp": {
                  Row: {
                    "actualizado": string,"creado": string,"error": string | null,"estado": string,"id": number,"para": string,"plantilla": string,"referencia": string | null,"tipo": string,"wamid": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado"?: string,"creado"?: string,"error"?: string | null,"estado"?: string,"id"?: never,"para": string,"plantilla": string,"referencia"?: string | null,"tipo": string,"wamid"?: string | null
                  }
                  Update: {
                    "actualizado"?: string,"creado"?: string,"error"?: string | null,"estado"?: string,"id"?: never,"para"?: string,"plantilla"?: string,"referencia"?: string | null,"tipo"?: string,"wamid"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"merchant_rules": {
                  Row: {
                    "activa": boolean,"ambito": Database["public"]['Enums']["ambito"] | null,"category_id": string,"created_at": string,"household_id": string,"id": string,"patron": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activa"?: boolean,"ambito"?: Database["public"]['Enums']["ambito"] | null,"category_id": string,"created_at"?: string,"household_id": string,"id"?: string,"patron": string
                  }
                  Update: {
                    "activa"?: boolean,"ambito"?: Database["public"]['Enums']["ambito"] | null,"category_id"?: string,"created_at"?: string,"household_id"?: string,"id"?: string,"patron"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "merchant_rules_category_id_household_id_fkey"
      columns: ["category_id","household_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "merchant_rules_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"metodos_pago": {
                  Row: {
                    "activo": boolean,"creado": string,"creado_por": string | null,"fuente_id": number,"household_id": string,"id": string,"marca": string | null,"tipo": string,"titular": string | null,"ultimos4": string | null,"vence": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"creado"?: string,"creado_por"?: string | null,"fuente_id": number,"household_id": string,"id"?: string,"marca"?: string | null,"tipo": string,"titular"?: string | null,"ultimos4"?: string | null,"vence"?: string | null
                  }
                  Update: {
                    "activo"?: boolean,"creado"?: string,"creado_por"?: string | null,"fuente_id"?: number,"household_id"?: string,"id"?: string,"marca"?: string | null,"tipo"?: string,"titular"?: string | null,"ultimos4"?: string | null,"vence"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "metodos_pago_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"ofertas": {
                  Row: {
                    "audiencia": string,"boton_texto": string | null,"boton_url": string | null,"clics": number,"creada_por": string | null,"created_at": string,"desde": string,"etiqueta": string,"hasta": string | null,"id": string,"lugar": string,"publicada": boolean,"texto": string,"titulo": string,"updated_at": string,"vistas": number
                  }
                  ComputedFields: never
                  Insert: {
                    "audiencia"?: string,"boton_texto"?: string | null,"boton_url"?: string | null,"clics"?: number,"creada_por"?: string | null,"created_at"?: string,"desde"?: string,"etiqueta"?: string,"hasta"?: string | null,"id"?: string,"lugar": string,"publicada"?: boolean,"texto"?: string,"titulo": string,"updated_at"?: string,"vistas"?: number
                  }
                  Update: {
                    "audiencia"?: string,"boton_texto"?: string | null,"boton_url"?: string | null,"clics"?: number,"creada_por"?: string | null,"created_at"?: string,"desde"?: string,"etiqueta"?: string,"hasta"?: string | null,"id"?: string,"lugar"?: string,"publicada"?: boolean,"texto"?: string,"titulo"?: string,"updated_at"?: string,"vistas"?: number
                  }
                  Relationships: [
                    
                  ]
                },"ofertas_cerradas": {
                  Row: {
                    "creado": string,"oferta_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado"?: string,"oferta_id": string,"user_id": string
                  }
                  Update: {
                    "creado"?: string,"oferta_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ofertas_cerradas_oferta_id_fkey"
      columns: ["oferta_id"]
isOneToOne: false
      referencedRelation: "ofertas"
      referencedColumns: ["id"]
    }
                  ]
                },"planes": {
                  Row: {
                    "codigo": string,"descripcion": string,"limites": NonNullable<Json>,"nombre": string,"orden": number,"para": string,"precio_anual": number,"precio_mensual": number,"publicado": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "codigo": string,"descripcion"?: string,"limites"?: NonNullable<Json>,"nombre": string,"orden"?: number,"para"?: string,"precio_anual": number,"precio_mensual": number,"publicado"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "codigo"?: string,"descripcion"?: string,"limites"?: NonNullable<Json>,"nombre"?: string,"orden"?: number,"para"?: string,"precio_anual"?: number,"precio_mensual"?: number,"publicado"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"plantillas_whatsapp": {
                  Row: {
                    "botones": NonNullable<Json>,"categoria": string,"created_at": string,"cuerpo": string,"editada_por": string | null,"ejemplos": (string)[],"encabezado": string,"enviada_en": string | null,"estado": string,"id": string,"idioma": string,"meta_id": string | null,"motivo_rechazo": string | null,"nombre": string,"pie": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "botones"?: NonNullable<Json>,"categoria"?: string,"created_at"?: string,"cuerpo"?: string,"editada_por"?: string | null,"ejemplos"?: (string)[],"encabezado"?: string,"enviada_en"?: string | null,"estado"?: string,"id"?: string,"idioma"?: string,"meta_id"?: string | null,"motivo_rechazo"?: string | null,"nombre": string,"pie"?: string,"updated_at"?: string
                  }
                  Update: {
                    "botones"?: NonNullable<Json>,"categoria"?: string,"created_at"?: string,"cuerpo"?: string,"editada_por"?: string | null,"ejemplos"?: (string)[],"encabezado"?: string,"enviada_en"?: string | null,"estado"?: string,"id"?: string,"idioma"?: string,"meta_id"?: string | null,"motivo_rechazo"?: string | null,"nombre"?: string,"pie"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"plataforma_config": {
                  Row: {
                    "clave": string,"updated_at": string,"valor": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "clave": string,"updated_at"?: string,"valor": NonNullable<Json>
                  }
                  Update: {
                    "clave"?: string,"updated_at"?: string,"valor"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"platform_staff": {
                  Row: {
                    "activo": boolean,"created_at": string,"invitado_por": string | null,"nombre": string,"rol": Database["public"]['Enums']["rol_staff"],"rol_personal": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"created_at"?: string,"invitado_por"?: string | null,"nombre": string,"rol": Database["public"]['Enums']["rol_staff"],"rol_personal"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "activo"?: boolean,"created_at"?: string,"invitado_por"?: string | null,"nombre"?: string,"rol"?: Database["public"]['Enums']["rol_staff"],"rol_personal"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "platform_staff_rol_personal_fkey"
      columns: ["rol_personal"]
isOneToOne: false
      referencedRelation: "roles_staff"
      referencedColumns: ["id"]
    }
                  ]
                },"receipts": {
                  Row: {
                    "archivo_path": string | null,"created_at": string,"created_by": string | null,"datos": NonNullable<Json>,"estado": Database["public"]['Enums']["comprobante_estado"],"household_id": string,"id": string,"mime": string | null,"nombre_archivo": string | null,"pregunta": string | null,"transaction_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archivo_path"?: string | null,"created_at"?: string,"created_by"?: string | null,"datos"?: NonNullable<Json>,"estado"?: Database["public"]['Enums']["comprobante_estado"],"household_id": string,"id"?: string,"mime"?: string | null,"nombre_archivo"?: string | null,"pregunta"?: string | null,"transaction_id"?: string | null
                  }
                  Update: {
                    "archivo_path"?: string | null,"created_at"?: string,"created_by"?: string | null,"datos"?: NonNullable<Json>,"estado"?: Database["public"]['Enums']["comprobante_estado"],"household_id"?: string,"id"?: string,"mime"?: string | null,"nombre_archivo"?: string | null,"pregunta"?: string | null,"transaction_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "receipts_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "receipts_transaction_id_household_id_fkey"
      columns: ["transaction_id","household_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"recuperaciones_2fa": {
                  Row: {
                    "actualizado": string,"cancelar_hash": string | null,"codigo_hash": string,"codigo_vence": string,"creado": string,"estado": string,"id": string,"intentos": number,"listo_desde": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado"?: string,"cancelar_hash"?: string | null,"codigo_hash": string,"codigo_vence": string,"creado"?: string,"estado"?: string,"id"?: string,"intentos"?: number,"listo_desde"?: string | null,"user_id": string
                  }
                  Update: {
                    "actualizado"?: string,"cancelar_hash"?: string | null,"codigo_hash"?: string,"codigo_vence"?: string,"creado"?: string,"estado"?: string,"id"?: string,"intentos"?: number,"listo_desde"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"recurring_rules": {
                  Row: {
                    "account_id": string,"activa": boolean,"category_id": string | null,"created_at": string,"cuenta_destino_id": string | null,"debt_id": string | null,"descripcion": string,"fecha_inicio": string,"frecuencia": Database["public"]['Enums']["frecuencia"],"goal_id": string | null,"household_id": string,"id": string,"member_id": string | null,"monto": number,"ocurrencias": number,"ocurrencias_max": number | null,"proxima_fecha": string,"recordar": boolean,"tipo": Database["public"]['Enums']["mov_tipo"]
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"activa"?: boolean,"category_id"?: string | null,"created_at"?: string,"cuenta_destino_id"?: string | null,"debt_id"?: string | null,"descripcion": string,"fecha_inicio": string,"frecuencia": Database["public"]['Enums']["frecuencia"],"goal_id"?: string | null,"household_id": string,"id"?: string,"member_id"?: string | null,"monto": number,"ocurrencias"?: number,"ocurrencias_max"?: number | null,"proxima_fecha": string,"recordar"?: boolean,"tipo"?: Database["public"]['Enums']["mov_tipo"]
                  }
                  Update: {
                    "account_id"?: string,"activa"?: boolean,"category_id"?: string | null,"created_at"?: string,"cuenta_destino_id"?: string | null,"debt_id"?: string | null,"descripcion"?: string,"fecha_inicio"?: string,"frecuencia"?: Database["public"]['Enums']["frecuencia"],"goal_id"?: string | null,"household_id"?: string,"id"?: string,"member_id"?: string | null,"monto"?: number,"ocurrencias"?: number,"ocurrencias_max"?: number | null,"proxima_fecha"?: string,"recordar"?: boolean,"tipo"?: Database["public"]['Enums']["mov_tipo"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "recurring_rules_account_id_household_id_fkey"
      columns: ["account_id","household_id"]
isOneToOne: false
      referencedRelation: "account_balances"
      referencedColumns: ["account_id","household_id"]
    },{
      foreignKeyName: "recurring_rules_account_id_household_id_fkey"
      columns: ["account_id","household_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "recurring_rules_category_id_household_id_fkey"
      columns: ["category_id","household_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "recurring_rules_cuenta_destino_id_household_id_fkey"
      columns: ["cuenta_destino_id","household_id"]
isOneToOne: false
      referencedRelation: "account_balances"
      referencedColumns: ["account_id","household_id"]
    },{
      foreignKeyName: "recurring_rules_cuenta_destino_id_household_id_fkey"
      columns: ["cuenta_destino_id","household_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "recurring_rules_debt_id_household_id_fkey"
      columns: ["debt_id","household_id"]
isOneToOne: false
      referencedRelation: "debts"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "recurring_rules_goal_id_household_id_fkey"
      columns: ["goal_id","household_id"]
isOneToOne: false
      referencedRelation: "budgets_goals"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "recurring_rules_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recurring_rules_member_id_household_id_fkey"
      columns: ["member_id","household_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"registro_tecnico": {
                  Row: {
                    "created_at": string,"detalle": NonNullable<Json>,"household_id": string,"id": number,"mensaje": string,"tipo": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"detalle"?: NonNullable<Json>,"household_id": string,"id"?: never,"mensaje": string,"tipo": string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"detalle"?: NonNullable<Json>,"household_id"?: string,"id"?: never,"mensaje"?: string,"tipo"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "registro_tecnico_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"reglas_comercio_globales": {
                  Row: {
                    "activa": boolean,"ambito": Database["public"]['Enums']["ambito"] | null,"categoria": string,"id": string,"origen": string,"pais": string,"patron": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activa"?: boolean,"ambito"?: Database["public"]['Enums']["ambito"] | null,"categoria": string,"id"?: string,"origen"?: string,"pais"?: string,"patron": string,"updated_at"?: string
                  }
                  Update: {
                    "activa"?: boolean,"ambito"?: Database["public"]['Enums']["ambito"] | null,"categoria"?: string,"id"?: string,"origen"?: string,"pais"?: string,"patron"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"reminders": {
                  Row: {
                    "account_id": string | null,"activo": boolean,"avisar_todos": boolean,"avisos": (number)[],"canales": (string)[],"creado_por": string | null,"created_at": string,"fecha": string,"household_id": string,"id": string,"monto": number | null,"nombre": string,"repetir": Database["public"]['Enums']["repeticion"]
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id"?: string | null,"activo"?: boolean,"avisar_todos"?: boolean,"avisos"?: (number)[],"canales"?: (string)[],"creado_por"?: string | null,"created_at"?: string,"fecha": string,"household_id": string,"id"?: string,"monto"?: number | null,"nombre": string,"repetir"?: Database["public"]['Enums']["repeticion"]
                  }
                  Update: {
                    "account_id"?: string | null,"activo"?: boolean,"avisar_todos"?: boolean,"avisos"?: (number)[],"canales"?: (string)[],"creado_por"?: string | null,"created_at"?: string,"fecha"?: string,"household_id"?: string,"id"?: string,"monto"?: number | null,"nombre"?: string,"repetir"?: Database["public"]['Enums']["repeticion"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "reminders_account_id_household_id_fkey"
      columns: ["account_id","household_id"]
isOneToOne: false
      referencedRelation: "account_balances"
      referencedColumns: ["account_id","household_id"]
    },{
      foreignKeyName: "reminders_account_id_household_id_fkey"
      columns: ["account_id","household_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "reminders_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"respuestas_guardadas": {
                  Row: {
                    "cuerpo": string,"id": string,"titulo": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cuerpo": string,"id"?: string,"titulo": string,"updated_at"?: string
                  }
                  Update: {
                    "cuerpo"?: string,"id"?: string,"titulo"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"roles_staff": {
                  Row: {
                    "creado_por": string | null,"created_at": string,"descripcion": string,"id": string,"nombre": string,"permisos": (Database["public"]['Enums']["permiso_staff"])[],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_por"?: string | null,"created_at"?: string,"descripcion"?: string,"id"?: string,"nombre": string,"permisos"?: (Database["public"]['Enums']["permiso_staff"])[],"updated_at"?: string
                  }
                  Update: {
                    "creado_por"?: string | null,"created_at"?: string,"descripcion"?: string,"id"?: string,"nombre"?: string,"permisos"?: (Database["public"]['Enums']["permiso_staff"])[],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"salud_registros": {
                  Row: {
                    "componente": string,"creado": string,"id": number,"ms": number,"ok": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "componente": string,"creado"?: string,"id"?: never,"ms"?: number,"ok": boolean
                  }
                  Update: {
                    "componente"?: string,"creado"?: string,"id"?: never,"ms"?: number,"ok"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"segmentos": {
                  Row: {
                    "actividad": string,"condiciones": (string)[],"creado_por": string | null,"created_at": string,"id": string,"nombre": string,"plan": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actividad"?: string,"condiciones"?: (string)[],"creado_por"?: string | null,"created_at"?: string,"id"?: string,"nombre": string,"plan"?: string
                  }
                  Update: {
                    "actividad"?: string,"condiciones"?: (string)[],"creado_por"?: string | null,"created_at"?: string,"id"?: string,"nombre"?: string,"plan"?: string
                  }
                  Relationships: [
                    
                  ]
                },"solicitudes_contador": {
                  Row: {
                    "ciudad": string | null,"clientes": number | null,"created_at": string,"estado": string,"firma": string,"id": string,"nombre": string,"nota": string | null,"pedida_por": string | null,"respondida_en": string | null,"respondida_por": string | null,"respuesta": string | null,"tarjeta": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ciudad"?: string | null,"clientes"?: number | null,"created_at"?: string,"estado"?: string,"firma": string,"id"?: string,"nombre": string,"nota"?: string | null,"pedida_por"?: string | null,"respondida_en"?: string | null,"respondida_por"?: string | null,"respuesta"?: string | null,"tarjeta"?: string | null
                  }
                  Update: {
                    "ciudad"?: string | null,"clientes"?: number | null,"created_at"?: string,"estado"?: string,"firma"?: string,"id"?: string,"nombre"?: string,"nota"?: string | null,"pedida_por"?: string | null,"respondida_en"?: string | null,"respondida_por"?: string | null,"respuesta"?: string | null,"tarjeta"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "solicitudes_contador_firma_fkey"
      columns: ["firma"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"solicitudes_privacidad": {
                  Row: {
                    "atendida_por": string | null,"canal": string,"created_at": string,"detalle": string | null,"estado": string,"exportada_en": string | null,"id": string,"numero": number,"recibida": string,"respuesta": string | null,"resuelta_en": string | null,"suprimida_en": string | null,"tipo": string,"titular_correo": string,"titular_nombre": string | null,"titular_user": string | null,"vence": string
                  }
                  ComputedFields: never
                  Insert: {
                    "atendida_por"?: string | null,"canal"?: string,"created_at"?: string,"detalle"?: string | null,"estado"?: string,"exportada_en"?: string | null,"id"?: string,"numero"?: never,"recibida"?: string,"respuesta"?: string | null,"resuelta_en"?: string | null,"suprimida_en"?: string | null,"tipo": string,"titular_correo": string,"titular_nombre"?: string | null,"titular_user"?: string | null,"vence": string
                  }
                  Update: {
                    "atendida_por"?: string | null,"canal"?: string,"created_at"?: string,"detalle"?: string | null,"estado"?: string,"exportada_en"?: string | null,"id"?: string,"numero"?: never,"recibida"?: string,"respuesta"?: string | null,"resuelta_en"?: string | null,"suprimida_en"?: string | null,"tipo"?: string,"titular_correo"?: string,"titular_nombre"?: string | null,"titular_user"?: string | null,"vence"?: string
                  }
                  Relationships: [
                    
                  ]
                },"staff_invitaciones": {
                  Row: {
                    "aceptada": string | null,"creada_por": string | null,"created_at": string,"email": string,"id": string,"nombre": string,"rol": Database["public"]['Enums']["rol_staff"],"rol_personal": string | null,"token_hash": string,"vence": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aceptada"?: string | null,"creada_por"?: string | null,"created_at"?: string,"email": string,"id"?: string,"nombre": string,"rol": Database["public"]['Enums']["rol_staff"],"rol_personal"?: string | null,"token_hash": string,"vence"?: string
                  }
                  Update: {
                    "aceptada"?: string | null,"creada_por"?: string | null,"created_at"?: string,"email"?: string,"id"?: string,"nombre"?: string,"rol"?: Database["public"]['Enums']["rol_staff"],"rol_personal"?: string | null,"token_hash"?: string,"vence"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_invitaciones_rol_personal_fkey"
      columns: ["rol_personal"]
isOneToOne: false
      referencedRelation: "roles_staff"
      referencedColumns: ["id"]
    }
                  ]
                },"suscripciones": {
                  Row: {
                    "cancelar_al_vencer": boolean,"created_at": string,"cupon": string | null,"cupon_periodos_restantes": number | null,"desde": string,"estado": string,"household_id": string,"monto_periodo": number,"periodo": string,"plan": string,"updated_at": string,"vence": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancelar_al_vencer"?: boolean,"created_at"?: string,"cupon"?: string | null,"cupon_periodos_restantes"?: number | null,"desde": string,"estado"?: string,"household_id": string,"monto_periodo": number,"periodo": string,"plan": string,"updated_at"?: string,"vence": string
                  }
                  Update: {
                    "cancelar_al_vencer"?: boolean,"created_at"?: string,"cupon"?: string | null,"cupon_periodos_restantes"?: number | null,"desde"?: string,"estado"?: string,"household_id"?: string,"monto_periodo"?: number,"periodo"?: string,"plan"?: string,"updated_at"?: string,"vence"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "suscripciones_household_id_fkey"
      columns: ["household_id"]
isOneToOne: true
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "suscripciones_plan_fkey"
      columns: ["plan"]
isOneToOne: false
      referencedRelation: "planes"
      referencedColumns: ["codigo"]
    }
                  ]
                },"tax_params": {
                  Row: {
                    "anio": number,"borrador": Json | null,"deducciones": NonNullable<Json>,"fuente": string | null,"id": string,"pais": string,"publicado": boolean,"publicado_en": string | null,"topes": NonNullable<Json>,"updated_at": string,"uvt_valor": number
                  }
                  ComputedFields: never
                  Insert: {
                    "anio": number,"borrador"?: Json | null,"deducciones"?: NonNullable<Json>,"fuente"?: string | null,"id"?: string,"pais": string,"publicado"?: boolean,"publicado_en"?: string | null,"topes": NonNullable<Json>,"updated_at"?: string,"uvt_valor": number
                  }
                  Update: {
                    "anio"?: number,"borrador"?: Json | null,"deducciones"?: NonNullable<Json>,"fuente"?: string | null,"id"?: string,"pais"?: string,"publicado"?: boolean,"publicado_en"?: string | null,"topes"?: NonNullable<Json>,"updated_at"?: string,"uvt_valor"?: number
                  }
                  Relationships: [
                    
                  ]
                },"tax_tags": {
                  Row: {
                    "codigo": string,"grupo": string | null,"id": string,"limite": string | null,"nombre": string,"pais": string,"renglon_formulario": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "codigo": string,"grupo"?: string | null,"id"?: string,"limite"?: string | null,"nombre": string,"pais": string,"renglon_formulario"?: string | null
                  }
                  Update: {
                    "codigo"?: string,"grupo"?: string | null,"id"?: string,"limite"?: string | null,"nombre"?: string,"pais"?: string,"renglon_formulario"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"ticket_mensajes": {
                  Row: {
                    "autor": string | null,"autor_nombre": string,"created_at": string,"cuerpo": string,"de_equipo": boolean,"id": number,"interno": boolean,"ticket_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "autor"?: string | null,"autor_nombre": string,"created_at"?: string,"cuerpo": string,"de_equipo": boolean,"id"?: never,"interno"?: boolean,"ticket_id": string
                  }
                  Update: {
                    "autor"?: string | null,"autor_nombre"?: string,"created_at"?: string,"cuerpo"?: string,"de_equipo"?: boolean,"id"?: never,"interno"?: boolean,"ticket_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ticket_mensajes_ticket_id_fkey"
      columns: ["ticket_id"]
isOneToOne: false
      referencedRelation: "tickets"
      referencedColumns: ["id"]
    }
                  ]
                },"tickets": {
                  Row: {
                    "asignado_a": string | null,"asunto": string,"canal": string,"categoria": string,"creado_nombre": string,"creado_por": string | null,"created_at": string,"escalado": boolean,"estado": string,"household_id": string | null,"id": string,"numero": number,"primera_respuesta": string | null,"prioridad": string,"resuelto_en": string | null,"sla_vence": string,"ultimo_mensaje": string
                  }
                  ComputedFields: never
                  Insert: {
                    "asignado_a"?: string | null,"asunto": string,"canal"?: string,"categoria"?: string,"creado_nombre": string,"creado_por"?: string | null,"created_at"?: string,"escalado"?: boolean,"estado"?: string,"household_id"?: string | null,"id"?: string,"numero"?: never,"primera_respuesta"?: string | null,"prioridad"?: string,"resuelto_en"?: string | null,"sla_vence": string,"ultimo_mensaje"?: string
                  }
                  Update: {
                    "asignado_a"?: string | null,"asunto"?: string,"canal"?: string,"categoria"?: string,"creado_nombre"?: string,"creado_por"?: string | null,"created_at"?: string,"escalado"?: boolean,"estado"?: string,"household_id"?: string | null,"id"?: string,"numero"?: never,"primera_respuesta"?: string | null,"prioridad"?: string,"resuelto_en"?: string | null,"sla_vence"?: string,"ultimo_mensaje"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tickets_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"transactions": {
                  Row: {
                    "account_id": string,"ambito": Database["public"]['Enums']["ambito"],"category_id": string | null,"client_id": string | null,"comercio": string | null,"created_at": string,"created_by": string | null,"cuenta_destino_id": string | null,"cuotas": number,"debt_id": string | null,"descripcion_banco": string | null,"estado": Database["public"]['Enums']["mov_estado"],"fecha": string,"goal_id": string | null,"household_id": string,"id": string,"import_batch_id": string | null,"import_hash": string | null,"import_hash_destino": string | null,"member_id": string | null,"monto": number,"nota": string | null,"origen": Database["public"]['Enums']["mov_origen"],"recurring_rule_id": string | null,"registro_ms": number | null,"tax_tag_id": string | null,"tipo": Database["public"]['Enums']["mov_tipo"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"ambito"?: Database["public"]['Enums']["ambito"],"category_id"?: string | null,"client_id"?: string | null,"comercio"?: string | null,"created_at"?: string,"created_by"?: string | null,"cuenta_destino_id"?: string | null,"cuotas"?: number,"debt_id"?: string | null,"descripcion_banco"?: string | null,"estado"?: Database["public"]['Enums']["mov_estado"],"fecha": string,"goal_id"?: string | null,"household_id": string,"id"?: string,"import_batch_id"?: string | null,"import_hash"?: string | null,"import_hash_destino"?: string | null,"member_id"?: string | null,"monto": number,"nota"?: string | null,"origen"?: Database["public"]['Enums']["mov_origen"],"recurring_rule_id"?: string | null,"registro_ms"?: number | null,"tax_tag_id"?: string | null,"tipo": Database["public"]['Enums']["mov_tipo"],"updated_at"?: string
                  }
                  Update: {
                    "account_id"?: string,"ambito"?: Database["public"]['Enums']["ambito"],"category_id"?: string | null,"client_id"?: string | null,"comercio"?: string | null,"created_at"?: string,"created_by"?: string | null,"cuenta_destino_id"?: string | null,"cuotas"?: number,"debt_id"?: string | null,"descripcion_banco"?: string | null,"estado"?: Database["public"]['Enums']["mov_estado"],"fecha"?: string,"goal_id"?: string | null,"household_id"?: string,"id"?: string,"import_batch_id"?: string | null,"import_hash"?: string | null,"import_hash_destino"?: string | null,"member_id"?: string | null,"monto"?: number,"nota"?: string | null,"origen"?: Database["public"]['Enums']["mov_origen"],"recurring_rule_id"?: string | null,"registro_ms"?: number | null,"tax_tag_id"?: string | null,"tipo"?: Database["public"]['Enums']["mov_tipo"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transactions_account_id_household_id_fkey"
      columns: ["account_id","household_id"]
isOneToOne: false
      referencedRelation: "account_balances"
      referencedColumns: ["account_id","household_id"]
    },{
      foreignKeyName: "transactions_account_id_household_id_fkey"
      columns: ["account_id","household_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "transactions_category_id_household_id_fkey"
      columns: ["category_id","household_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "transactions_cuenta_destino_id_household_id_fkey"
      columns: ["cuenta_destino_id","household_id"]
isOneToOne: false
      referencedRelation: "account_balances"
      referencedColumns: ["account_id","household_id"]
    },{
      foreignKeyName: "transactions_cuenta_destino_id_household_id_fkey"
      columns: ["cuenta_destino_id","household_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "transactions_debt_id_household_id_fkey"
      columns: ["debt_id","household_id"]
isOneToOne: false
      referencedRelation: "debts"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "transactions_goal_id_household_id_fkey"
      columns: ["goal_id","household_id"]
isOneToOne: false
      referencedRelation: "budgets_goals"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "transactions_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_import_batch_id_household_id_fkey"
      columns: ["import_batch_id","household_id"]
isOneToOne: false
      referencedRelation: "import_batches"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "transactions_member_id_household_id_fkey"
      columns: ["member_id","household_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "transactions_recurring_rule_id_household_id_fkey"
      columns: ["recurring_rule_id","household_id"]
isOneToOne: false
      referencedRelation: "recurring_rules"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "transactions_tax_tag_id_fkey"
      columns: ["tax_tag_id"]
isOneToOne: false
      referencedRelation: "tax_tags"
      referencedColumns: ["id"]
    }
                  ]
                },"trm": {
                  Row: {
                    "creada": string,"fecha": string,"fuente": string,"valor": number
                  }
                  ComputedFields: never
                  Insert: {
                    "creada"?: string,"fecha": string,"fuente"?: string,"valor": number
                  }
                  Update: {
                    "creada"?: string,"fecha"?: string,"fuente"?: string,"valor"?: number
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "account_balances": {
                  Row: {
                    "account_id": string,"household_id": string,"saldo": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "accounts_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "academia_calificar":
{ Args: { "p_clave": string,"p_estrellas": number }; Returns: undefined
                           },
"academia_vista":
{ Args: { "p_clave": string }; Returns: undefined
                           },
"aceptar_consentimientos":
{ Args: { "p_comunicaciones": boolean,"p_version": string }; Returns: undefined
                           },
"aceptar_invitacion":
{ Args: { "p_nombre": string,"p_token": string }; Returns: string
                           },
"aceptar_vigentes":
{ Args: { "p_comunicaciones"?: boolean }; Returns: undefined
                           },
"acumulados_tributarios":
{ Args: { "p_anio": number,"p_household": string }; Returns: {
              "compras_consumos": number,"consignaciones": number,"consumos_tarjeta": number,"ingresos_brutos": number,"member_id": string,"nombre": string,"patrimonio_bruto": number
            }[]
                           },
"aplicar_recuperacion_2fa":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"archivo_confirmar":
{ Args: { "p_bytes": number,"p_ruta": string }; Returns: Json
                           },
"archivo_reservar":
{ Args: { "p_bytes": number,"p_hogar": string,"p_mime": string,"p_nombre"?: string,"p_origen": string }; Returns: string
                           },
"archivos_olvidar":
{ Args: { "p_rutas": (string)[] }; Returns: number
                           },
"archivos_pendientes_viejos":
{ Args: { "p_limite"?: number }; Returns: string[]
                           },
"borrar_mis_codigos_respaldo":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"campana_avance":
{ Args: { "p_alcance": number,"p_cursor": string,"p_enviados": number,"p_id": string,"p_termino": boolean }; Returns: undefined
                           },
"campana_hogares":
{ Args: { "p_campana": string }; Returns: string[]
                           },
"campana_reclamar":
{ Args: Record<PropertyKey, never>; Returns: {
              "alcance": number,
"asunto": string,
"asunto_b": string | null,
"bloques": Json | null,
"boton_texto": string | null,
"boton_url": string | null,
"canal": string,
"creada_nombre": string,
"creada_por": string | null,
"created_at": string,
"cuerpo": string,
"cursor_hogar": string | null,
"enviada_en": string | null,
"enviados": number,
"estado": string,
"id": string,
"intentos": number,
"nombre": string,
"plantilla_whatsapp": string | null,
"programada_para": string | null,
"prueba_ab_pct": number,
"segmento": string,
"segmento_propio": string | null,
"titulo": string,
"transaccional": boolean,
"vista_previa": string | null,
"whatsapp_vars": (string)[]
            }
                          SetofOptions: {
        from: "*"
        to: "campanas"
        isOneToOne: true
        isSetofReturn: false
      } },
"cancelar_al_vencer":
{ Args: { "p_cancelar": boolean,"p_hogar": string }; Returns: undefined
                           },
"cancelar_mi_recuperacion_2fa":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"cerrar_oferta":
{ Args: { "p_id": string }; Returns: undefined
                           },
"clic_enlace":
{ Args: { "p_id": string }; Returns: string
                           },
"clic_oferta":
{ Args: { "p_id": string }; Returns: string
                           },
"clic_recomendacion":
{ Args: { "p_id": string }; Returns: string
                           },
"cobro_pendiente":
{ Args: { "p_hogar": string }; Returns: Json
                           },
"cobro_transaccion":
{ Args: { "p_metodo_pago": string,"p_referencia": string,"p_transaccion": string }; Returns: undefined
                           },
"cobros_para_debitar":
{ Args: { "p_hoy": string }; Returns: {
              "email": string,"fuente_id": number,"household_id": string,"intentos": number,"metodo_pago_id": string,"monto": number,"referencia": string
            }[]
                           },
"codigos_respaldo_disponibles":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"consola_academia":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_accesos":
{ Args: { "p_hogar": string }; Returns: Json
                           },
"consola_aceptar_invitacion":
{ Args: { "p_token": string }; Returns: Database["public"]['Enums']["rol_staff"]
                           },
"consola_activar":
{ Args: { "p_activo": boolean,"p_user": string }; Returns: undefined
                           },
"consola_actualizar_ticket":
{ Args: { "p_asignado": string,"p_escalado": boolean,"p_estado": string,"p_id": string,"p_prioridad": string }; Returns: undefined
                           },
"consola_analitica":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_analitica_periodo":
{ Args: { "p_dias"?: number }; Returns: Json
                           },
"consola_auditoria":
{ Args: { "p_antes"?: number,"p_limite"?: number }; Returns: {
              "accion": string,"creada": string,"detalle": Json,"id": number,"ip": string,"objeto_nombre": string,"objeto_tipo": string,"quien_nombre": string
            }[]
                           },
"consola_buscar_cobros":
{ Args: { "p_q": string }; Returns: Json
                           },
"consola_cambiar_plan":
{ Args: { "p_id": string,"p_motivo": string,"p_plan": string }; Returns: undefined
                           },
"consola_cambiar_rol":
{ Args: { "p_rol": Database["public"]['Enums']["rol_staff"],"p_rol_personal"?: string,"p_user": string }; Returns: undefined
                           },
"consola_campana_canal":
{ Args: { "p_canal": string,"p_id": string,"p_plantilla": string,"p_vars": (string)[] }; Returns: undefined
                           },
"consola_campanas":
{ Args: Record<PropertyKey, never>; Returns: {
              "alcance": number,
"asunto": string,
"asunto_b": string | null,
"bloques": Json | null,
"boton_texto": string | null,
"boton_url": string | null,
"canal": string,
"creada_nombre": string,
"creada_por": string | null,
"created_at": string,
"cuerpo": string,
"cursor_hogar": string | null,
"enviada_en": string | null,
"enviados": number,
"estado": string,
"id": string,
"intentos": number,
"nombre": string,
"plantilla_whatsapp": string | null,
"programada_para": string | null,
"prueba_ab_pct": number,
"segmento": string,
"segmento_propio": string | null,
"titulo": string,
"transaccional": boolean,
"vista_previa": string | null,
"whatsapp_vars": (string)[]
            }[]
                          SetofOptions: {
        from: "*"
        to: "campanas"
        isOneToOne: false
        isSetofReturn: true
      } },
"consola_cancelar_campana":
{ Args: { "p_id": string }; Returns: undefined
                           },
"consola_cancelar_invitacion":
{ Args: { "p_id": string }; Returns: undefined
                           },
"consola_catalogos":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_catalogos_uso":
{ Args: { "p_pais": string }; Returns: Json
                           },
"consola_cerrar_sesiones":
{ Args: { "p_user": string }; Returns: number
                           },
"consola_cobros":
{ Args: { "p_antes"?: string,"p_estado"?: string,"p_limite"?: number }; Returns: {
              "creado": string,"cupon": string,"descuento": number,"error": string,"estado": string,"factura_estado": string,"hogar": string,"household_id": string,"id": string,"metodo": string,"metodo_detalle": string,"monto": number,"motivo": string,"pagado_en": string,"pasarela": string,"periodo": string,"plan": string,"referencia": string
            }[]
                           },
"consola_cobros_por_conciliar":
{ Args: Record<PropertyKey, never>; Returns: {
              "referencia": string,"transaccion_id": string
            }[]
                           },
"consola_cobros_resumen":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_comunicaciones":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_contadores":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_contadores_conversion":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_correos_resumen":
{ Args: Record<PropertyKey, never>; Returns: {
              "abiertos": number,"clics": number,"entregados": number,"enviados": number,"etiqueta": string,"rebotados": number,"ultimo": string
            }[]
                           },
"consola_crear_hogar":
{ Args: { "p_correo": string,"p_nombre": string }; Returns: Json
                           },
"consola_crear_ticket":
{ Args: { "p_asunto": string,"p_canal": string,"p_categoria": string,"p_correo": string,"p_mensaje": string,"p_nombre": string,"p_prioridad": string }; Returns: string
                           },
"consola_cupones":
{ Args: Record<PropertyKey, never>; Returns: {
              "activo": boolean,
"codigo": string,
"created_at": string,
"descripcion": string,
"desde": string,
"hasta": string | null,
"periodo": string | null,
"periodos": number | null,
"planes": (string)[],
"tipo": string,
"usos": number,
"usos_max": number | null,
"valor": number
            }[]
                          SetofOptions: {
        from: "*"
        to: "cupones"
        isOneToOne: false
        isSetofReturn: true
      } },
"consola_desbloquear":
{ Args: { "p_user": string }; Returns: undefined
                           },
"consola_descartar_parametros":
{ Args: { "p_anio": number,"p_pais": string }; Returns: undefined
                           },
"consola_desconectar_integracion":
{ Args: { "p_proveedor": string }; Returns: undefined
                           },
"consola_equipo":
{ Args: Record<PropertyKey, never>; Returns: {
              "activo": boolean,"created_at": string,"dos_pasos": string,"email": string,"nombre": string,"rol": Database["public"]['Enums']["rol_staff"],"rol_nombre": string,"rol_personal": string,"telefono": string,"ultimo_ingreso": string,"user_id": string
            }[]
                           },
"consola_etiqueta_detalle":
{ Args: { "p_codigo": string,"p_grupo": string,"p_limite": string,"p_pais": string }; Returns: undefined
                           },
"consola_etiquetas_uso":
{ Args: { "p_pais": string }; Returns: Json
                           },
"consola_exportar_auditoria":
{ Args: { "p_desde": string,"p_hasta": string }; Returns: {
              "accion": string,
"agente": string | null,
"creada": string,
"detalle": NonNullable<Json>,
"id": number,
"ip": string | null,
"objeto_id": string | null,
"objeto_nombre": string | null,
"objeto_tipo": string | null,
"quien": string | null,
"quien_nombre": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "auditoria"
        isOneToOne: false
        isSetofReturn: true
      } },
"consola_exportar_titular":
{ Args: { "p_id": string }; Returns: Json
                           },
"consola_funciones":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_guardar_ajuste":
{ Args: { "p_clave": string,"p_valor": Json }; Returns: undefined
                           },
"consola_guardar_aliado":
{ Args: { "p": Json }; Returns: string
                           },
"consola_guardar_calendario":
{ Args: { "p_anio": number,"p_fechas": Json,"p_pais": string }; Returns: undefined
                           },
"consola_guardar_campana":
{ Args: { "p_asunto": string,"p_boton_texto": string,"p_boton_url": string,"p_cuerpo": string,"p_id": string,"p_nombre": string,"p_programada": string,"p_segmento": string,"p_titulo": string }; Returns: string
                           },
"consola_guardar_campana_editor":
{ Args: { "p": Json }; Returns: string
                           },
"consola_guardar_categoria_base":
{ Args: { "p_activa": boolean,"p_clase": Database["public"]['Enums']["categoria_clase"],"p_esencial": boolean,"p_etiqueta": string,"p_excluir": boolean,"p_id": string,"p_nombre": string,"p_orden": number,"p_padre": string,"p_tipo": Database["public"]['Enums']["categoria_tipo"] }; Returns: string
                           },
"consola_guardar_config":
{ Args: { "p_clave": string,"p_valor": Json }; Returns: undefined
                           },
"consola_guardar_config_ia":
{ Args: { "p_clave": string,"p_valor": Json }; Returns: undefined
                           },
"consola_guardar_cupon":
{ Args: { "p_activo": boolean,"p_codigo": string,"p_descripcion": string,"p_desde": string,"p_hasta": string,"p_periodo": string,"p_periodos": number,"p_planes": (string)[],"p_tipo": string,"p_usos_max": number,"p_valor": number }; Returns: undefined
                           },
"consola_guardar_enlace":
{ Args: { "p": Json }; Returns: string
                           },
"consola_guardar_etiqueta":
{ Args: { "p_codigo": string,"p_nombre": string,"p_pais": string,"p_renglon": string }; Returns: undefined
                           },
"consola_guardar_formato":
{ Args: { "p_activo": boolean,"p_banco": string,"p_encabezados": (string)[],"p_id": string,"p_mapeo": Json }; Returns: string
                           },
"consola_guardar_funcion":
{ Args: { "p_activa": boolean,"p_clave": string,"p_descripcion": string,"p_planes": (string)[],"p_porcentaje": number,"p_solo_equipo": boolean }; Returns: undefined
                           },
"consola_guardar_integracion":
{ Args: { "p_activa": boolean,"p_config": Json,"p_proveedor": string,"p_secretos": Json }; Returns: undefined
                           },
"consola_guardar_inversion":
{ Args: { "p_canal": string,"p_mes": string,"p_monto": number }; Returns: undefined
                           },
"consola_guardar_ips":
{ Args: { "p_activo": boolean,"p_ip_actual": string,"p_ips": (string)[] }; Returns: undefined
                           },
"consola_guardar_leccion":
{ Args: { "p": Json }; Returns: string
                           },
"consola_guardar_oferta":
{ Args: { "p": Json }; Returns: string
                           },
"consola_guardar_parametros":
{ Args: { "p_anio": number,"p_deducciones": Json,"p_fuente": string,"p_pais": string,"p_topes": Json,"p_uvt": number }; Returns: undefined
                           },
"consola_guardar_plan":
{ Args: { "p_anual": number,"p_codigo": string,"p_limites": Json,"p_mensual": number,"p_nombre": string,"p_publicado": boolean }; Returns: undefined
                           },
"consola_guardar_plantilla":
{ Args: { "p": Json }; Returns: string
                           },
"consola_guardar_recomendacion":
{ Args: { "p": Json }; Returns: undefined
                           },
"consola_guardar_regla_global":
{ Args: { "p_activa": boolean,"p_ambito": Database["public"]['Enums']["ambito"],"p_categoria": string,"p_id": string,"p_origen": string,"p_patron": string }; Returns: string
                           },
"consola_guardar_respuesta":
{ Args: { "p_borrar"?: boolean,"p_cuerpo": string,"p_id": string,"p_titulo": string }; Returns: undefined
                           },
"consola_guardar_rol":
{ Args: { "p": Json }; Returns: string
                           },
"consola_guardar_ruta":
{ Args: { "p": Json }; Returns: undefined
                           },
"consola_guardar_segmento":
{ Args: { "p": Json }; Returns: undefined
                           },
"consola_guardar_taller":
{ Args: { "p": Json }; Returns: undefined
                           },
"consola_guardar_version":
{ Args: { "p_avisar": boolean,"p_contenido": string,"p_id": string,"p_pedir": boolean,"p_resumen": string,"p_vigente": string }; Returns: undefined
                           },
"consola_hogar":
{ Args: { "p_id": string }; Returns: Json
                           },
"consola_hogar_cobros":
{ Args: { "p_id": string }; Returns: Json
                           },
"consola_hogares":
{ Args: { "p_antes"?: string,"p_buscar"?: string,"p_filtro"?: string,"p_limite"?: number }; Returns: {
              "admin_nombre": string,"created_at": string,"en_prueba": boolean,"estado": string,"id": string,"miembros": number,"movimientos_30d": number,"mrr": number,"nombre": string,"plan": string,"plan_efectivo": string,"ultimo_uso": string
            }[]
                           },
"consola_hogares_conteos":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_ia":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_importar_reglas":
{ Args: { "p_filas": Json }; Returns: number
                           },
"consola_insignias":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_integraciones":
{ Args: Record<PropertyKey, never>; Returns: {
              "activa": boolean,"actualizada_en": string,"actualizada_por": string,"config": Json,"proveedor": string,"secretos": Json,"ultimo_evento": string,"verificacion": Json,"verificada_en": string
            }[]
                           },
"consola_invitaciones":
{ Args: Record<PropertyKey, never>; Returns: {
              "creada_por": string,"created_at": string,"email": string,"id": string,"nombre": string,"rol": Database["public"]['Enums']["rol_staff"],"rol_nombre": string,"rol_personal": string,"vence": string
            }[]
                           },
"consola_invitar":
{ Args: { "p_email": string,"p_nombre": string,"p_rol": Database["public"]['Enums']["rol_staff"],"p_rol_personal"?: string }; Returns: string
                           },
"consola_legal":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_liquidar_comisiones":
{ Args: { "p_mes": string }; Returns: Json
                           },
"consola_marcar_comision":
{ Args: { "p_id": string,"p_pagada": boolean }; Returns: undefined
                           },
"consola_marcar_reembolso":
{ Args: { "p_bajar_plan": boolean,"p_cobro": string,"p_motivo": string }; Returns: undefined
                           },
"consola_marcar_revision_tributaria":
{ Args: { "p_pais": string,"p_quien": string }; Returns: undefined
                           },
"consola_matriz_permisos":
{ Args: Record<PropertyKey, never>; Returns: {
              "permisos": (Database["public"]['Enums']["permiso_staff"])[],"rol": Database["public"]['Enums']["rol_staff"]
            }[]
                           },
"consola_mensajes_whatsapp":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_metricas":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_metricas_periodo":
{ Args: { "p_dias"?: number }; Returns: Json
                           },
"consola_nota_hogar":
{ Args: { "p_id": string,"p_texto": string }; Returns: undefined
                           },
"consola_nueva_version":
{ Args: { "p_doc": string,"p_mayor": boolean }; Returns: string
                           },
"consola_nuevo_documento":
{ Args: { "p_clave": string,"p_nombre": string }; Returns: undefined
                           },
"consola_ofertas":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_ordenar_lecciones":
{ Args: { "p_ids": (string)[],"p_ruta": string }; Returns: undefined
                           },
"consola_pagar_comisiones":
{ Args: { "p_mes": string }; Returns: Json
                           },
"consola_parametros":
{ Args: { "p_pais": string }; Returns: Json
                           },
"consola_pedir_acceso":
{ Args: { "p_hogar": string,"p_horas": number,"p_motivo": string }; Returns: (string)[]
                           },
"consola_pedir_revision":
{ Args: { "p_correo": string,"p_id": string,"p_token": string }; Returns: undefined
                           },
"consola_planes":
{ Args: Record<PropertyKey, never>; Returns: {
              "codigo": string,
"descripcion": string,
"limites": NonNullable<Json>,
"nombre": string,
"orden": number,
"para": string,
"precio_anual": number,
"precio_mensual": number,
"publicado": boolean,
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "planes"
        isOneToOne: false
        isSetofReturn: true
      } },
"consola_plantilla_enviada":
{ Args: { "p_estado": string,"p_id": string,"p_meta_id": string }; Returns: undefined
                           },
"consola_plantilla_estado_meta":
{ Args: { "p_estado": string,"p_idioma": string,"p_meta_id": string,"p_motivo": string,"p_nombre": string }; Returns: boolean
                           },
"consola_plantillas_whatsapp":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_privacidad_kpis":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_publicar_leccion":
{ Args: { "p_id": string,"p_publicar": boolean }; Returns: undefined
                           },
"consola_publicar_parametros":
{ Args: { "p_anio": number,"p_pais": string }; Returns: undefined
                           },
"consola_publicar_version":
{ Args: { "p_id": string }; Returns: undefined
                           },
"consola_reenviar_invitacion":
{ Args: { "p_correo": string,"p_hogar": string }; Returns: Json
                           },
"consola_registrar_ingreso":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"consola_registrar_solicitud":
{ Args: { "p_correo": string,"p_detalle": string,"p_nombre": string,"p_recibida": string,"p_tipo": string }; Returns: string
                           },
"consola_registrar_verificacion":
{ Args: { "p_detalle": string,"p_ok": boolean,"p_proveedor": string }; Returns: undefined
                           },
"consola_responder_solicitud":
{ Args: { "p_estado": string,"p_id": string,"p_respuesta": string }; Returns: string
                           },
"consola_responder_solicitud_contador":
{ Args: { "p_accion": string,"p_id": string,"p_mensaje": string }; Returns: string
                           },
"consola_responder_ticket":
{ Args: { "p_cuerpo": string,"p_estado": string,"p_id": string,"p_interno": boolean }; Returns: string
                           },
"consola_restablecer_2fa":
{ Args: { "p_user": string }; Returns: undefined
                           },
"consola_roles":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_salud":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_segmentos":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_segmentos_todos":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_sistema":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_solicitudes_contador":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_solicitudes_privacidad":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_soporte_tiempos":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_supresion":
{ Args: { "p_ejecutar": boolean,"p_id": string }; Returns: Json
                           },
"consola_suspender":
{ Args: { "p_id": string,"p_motivo": string,"p_suspender": boolean }; Returns: undefined
                           },
"consola_ticket":
{ Args: { "p_id": string }; Returns: Json
                           },
"consola_tickets":
{ Args: { "p_asignado": string,"p_estado": string }; Returns: Json
                           },
"consola_usuarios":
{ Args: { "p_antes"?: string,"p_buscar"?: string,"p_filtro"?: string,"p_limite"?: number }; Returns: {
              "created_at": string,"dos_pasos": boolean,"email": string,"es_equipo": boolean,"hogar": string,"hogar_id": string,"nombre": string,"rol": Database["public"]['Enums']["rol_miembro"],"ultimo_ingreso": string,"user_id": string
            }[]
                           },
"consola_usuarios_conteos":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consola_usuarios_estado":
{ Args: { "p_ids": (string)[] }; Returns: {
              "bloqueado": boolean,"hogares": number,"intentos": number,"user_id": string
            }[]
                           },
"consola_ver_correo":
{ Args: { "p_user": string }; Returns: string
                           },
"consola_ver_finanzas":
{ Args: { "p_hogar": string }; Returns: Json
                           },
"consola_ver_invitacion":
{ Args: { "p_token": string }; Returns: {
              "email": string,"nombre": string,"rol": Database["public"]['Enums']["rol_staff"],"vencida": boolean
            }[]
                           },
"consola_verificar_contador":
{ Args: { "p_id": string,"p_verificada": boolean }; Returns: undefined
                           },
"correos_de_usuarios":
{ Args: { "p_ids": (string)[] }; Returns: {
              "email": string,"id": string
            }[]
                           },
"correos_del_equipo":
{ Args: { "p_roles": (string)[] }; Returns: {
              "email": string,"nombre": string
            }[]
                           },
"correos_titulares":
{ Args: { "p_despues": string,"p_limite": number }; Returns: {
              "email": string,"id": string
            }[]
                           },
"cotizar_plan":
{ Args: { "p_cupon"?: string,"p_hogar": string,"p_periodo": string,"p_plan": string }; Returns: Json
                           },
"crear_cobro":
{ Args: { "p_cupon"?: string,"p_hogar": string,"p_periodo": string,"p_plan": string }; Returns: Json
                           },
"crear_codigo_whatsapp":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"crear_hogar":
{ Args: { "p_canal"?: string,"p_nombre": string,"p_nombre_miembro": string,"p_ref"?: string }; Returns: string
                           },
"crear_ticket":
{ Args: { "p_asunto": string,"p_categoria": string,"p_cuerpo": string,"p_hogar": string }; Returns: string
                           },
"custom_access_token_hook":
{ Args: { "event": Json }; Returns: Json
                           },
"desvincular_whatsapp":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"elegir_hogar":
{ Args: { "p_hogar": string }; Returns: undefined
                           },
"generar_codigos_respaldo":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"generar_pagos_mes":
{ Args: { "p_household": string }; Returns: number
                           },
"generar_recurrentes_hogar":
{ Args: { "p_household": string }; Returns: number
                           },
"guardar_contacto":
{ Args: { "p_telefono": string,"p_whatsapp": boolean }; Returns: undefined
                           },
"guardar_digitos_cedula":
{ Args: { "p_digitos": string,"p_member": string }; Returns: undefined
                           },
"guardar_metodo_pago":
{ Args: { "p_fuente": number,"p_hogar": string,"p_marca": string,"p_tipo": string,"p_titular": string,"p_ultimos4": string,"p_usuario": string,"p_vence": string }; Returns: string
                           },
"guardar_presupuesto":
{ Args: { "p_hogar": string,"p_items": Json }; Returns: undefined
                           },
"guardar_recordatorio_whatsapp":
{ Args: { "p_hora": number }; Returns: undefined
                           },
"importar_categorias":
{ Args: { "p_hogar": string,"p_items": Json }; Returns: Json
                           },
"ingreso_bloqueado":
{ Args: { "p_email": string }; Returns: number
                           },
"iniciar_prueba":
{ Args: { "p_hogar": string }; Returns: string
                           },
"inscribir_taller":
{ Args: { "p_id": string,"p_inscribir": boolean }; Returns: Json
                           },
"integracion_evento":
{ Args: { "p_proveedor": string }; Returns: undefined
                           },
"integracion_leer":
{ Args: { "p_proveedor": string }; Returns: Json
                           },
"legal_avisos_pendientes":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"mensaje_entrante_nuevo":
{ Args: { "p_canal": string,"p_id": string }; Returns: boolean
                           },
"mensaje_whatsapp_estado":
{ Args: { "p_error"?: string,"p_estado": string,"p_wamid": string }; Returns: undefined
                           },
"mi_firma":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"mi_oferta":
{ Args: { "p_lugar": string }; Returns: Json
                           },
"mi_plan":
{ Args: { "p_hogar": string }; Returns: Json
                           },
"mi_recuperacion_2fa":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"mis_clientes":
{ Args: Record<PropertyKey, never>; Returns: {
              "admin_nombre": string,"created_at": string,"id": string,"miembros": number,"movimientos_30d": number,"nombre": string,"pais": string,"ultimo_movimiento": string
            }[]
                           },
"mis_funciones":
{ Args: Record<PropertyKey, never>; Returns: (string)[]
                           },
"mis_hogares_lista":
{ Args: Record<PropertyKey, never>; Returns: {
              "activo": boolean,"id": string,"nombre": string,"plan": string,"rol": Database["public"]['Enums']["rol_miembro"]
            }[]
                           },
"mis_pendientes_legales":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"mis_permisos_staff":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"mis_recomendaciones":
{ Args: { "p_lugar": string }; Returns: Json
                           },
"obtener_ref":
{ Args: { "p_hogar": string }; Returns: string
                           },
"plantilla_estado_meta":
{ Args: { "p_estado": string,"p_idioma": string,"p_meta_id": string,"p_motivo": string,"p_nombre": string }; Returns: boolean
                           },
"procesar_vencimientos":
{ Args: { "p_hoy": string }; Returns: Json
                           },
"purgar_retencion":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"quitar_metodo_pago":
{ Args: { "p_hogar": string }; Returns: undefined
                           },
"recordatorios_whatsapp":
{ Args: { "p_hora": number }; Returns: {
              "nombre": string,"telefono": string
            }[]
                           },
"recuperacion_2fa_cancelar":
{ Args: { "p_token": string }; Returns: boolean
                           },
"recuperacion_2fa_confirmar":
{ Args: { "p_clave": string,"p_codigo": string,"p_user": string }; Returns: Json
                           },
"recuperacion_2fa_solicitar":
{ Args: { "p_user": string }; Returns: string
                           },
"registrar_costo_ia":
{ Args: { "p_entrada": number,"p_hogar": string,"p_modelo": string,"p_ms": number,"p_salida": number }; Returns: undefined
                           },
"registrar_error":
{ Args: { "p_detalle"?: Json,"p_hogar": string,"p_mensaje": string,"p_tipo": string }; Returns: undefined
                           },
"registrar_ingreso":
{ Args: { "p_email": string,"p_ok": boolean }; Returns: undefined
                           },
"registrar_pago_wompi":
{ Args: { "p_detalle": string,"p_estado": string,"p_evento": string,"p_metodo": string,"p_monto_centavos": number,"p_payload": Json,"p_referencia": string,"p_transaccion": string }; Returns: Json
                           },
"reservar_uso_ia":
{ Args: { "p_cantidad"?: number,"p_hogar": string,"p_tipo": string }; Returns: undefined
                           },
"responder_acceso_soporte":
{ Args: { "p_accion": string,"p_id": string }; Returns: undefined
                           },
"responder_ticket":
{ Args: { "p_cerrar"?: boolean,"p_cuerpo": string,"p_ticket": string }; Returns: undefined
                           },
"revision_legal_responder":
{ Args: { "p_aprobada": boolean,"p_nombre": string,"p_nota": string,"p_token": string }; Returns: undefined
                           },
"revision_legal_ver":
{ Args: { "p_token": string }; Returns: Json
                           },
"revision_seguridad":
{ Args: Record<PropertyKey, never>; Returns: {
              "objeto": string,"tipo": string
            }[]
                           },
"salud_registrar":
{ Args: { "p_componente": string,"p_ms": number,"p_ok": boolean }; Returns: undefined
                           },
"solicitar_privacidad":
{ Args: { "p_detalle": string,"p_tipo": string }; Returns: string
                           },
"solicitar_verificacion_contador":
{ Args: { "p_ciudad": string,"p_clientes": number,"p_firma": string,"p_nota": string,"p_tarjeta": string }; Returns: string
                           },
"talleres_academia":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"telefonos_del_equipo":
{ Args: { "p_roles": (string)[] }; Returns: {
              "nombre": string,"telefono": string
            }[]
                           },
"telefonos_whatsapp":
{ Args: { "p_ids": (string)[] }; Returns: {
              "telefono": string,"user_id": string
            }[]
                           },
"tickets_sin_respuesta":
{ Args: Record<PropertyKey, never>; Returns: {
              "asunto": string,"creado": string,"id": string,"numero": number
            }[]
                           },
"totales_por_categoria":
{ Args: { "p_desde": string,"p_hasta": string,"p_household": string }; Returns: {
              "cantidad": number,"category_id": string,"estado": Database["public"]['Enums']["mov_estado"],"mes": string,"tipo": Database["public"]['Enums']["mov_tipo"],"total": number
            }[]
                           },
"usar_codigo_respaldo":
{ Args: { "p_codigo": string }; Returns: boolean
                           },
"usuario_por_telefono":
{ Args: { "p_telefono": string }; Returns: {
              "email": string,"user_id": string
            }[]
                           },
"ver_invitacion":
{ Args: { "p_token": string }; Returns: {
              "email": string,"hogar": string,"rol": Database["public"]['Enums']["rol_miembro"],"vigente": boolean
            }[]
                           },
"verificar_contrasena_actual":
{ Args: { "clave": string }; Returns: boolean
                           },
"vincular_whatsapp":
{ Args: { "p_codigo": string,"p_telefono": string }; Returns: string
                           },
"whatsapp_recordatorio":
{ Args: { "p_hora": number,"p_telefono": string }; Returns: undefined
                           }
          }
          Enums: {
            "adjunto_tipo": "factura"|"certificado"|"extracto","ambito": "personal"|"negocio","categoria_clase": "gasto"|"ingreso","categoria_tipo": "fijo"|"variable","comprobante_estado": "procesando"|"registrado"|"soporte"|"por_revisar"|"descartado"|"error","cuenta_tipo": "banco"|"efectivo"|"tarjeta"|"billetera","frecuencia": "semanal"|"quincenal"|"mensual"|"bimestral"|"trimestral"|"semestral"|"anual","meta_tipo": "presupuesto"|"meta","mov_estado": "confirmado"|"programado","mov_origen": "manual"|"importacion"|"recurrente"|"ocr"|"whatsapp"|"banco","mov_tipo": "ingreso"|"gasto"|"transferencia","periodo": "mensual"|"anual"|"unico","permiso_staff": "ver_hogares"|"ver_finanzas"|"usuarios"|"tickets"|"cobros"|"planes"|"parametros"|"campanas"|"contenido_app"|"equipo"|"exportar"|"sistema"|"auditoria","repeticion": "una_vez"|"mensual"|"anual","rol_miembro": "admin"|"editor"|"contador"|"familiar","rol_staff": "superadmin"|"soporte"|"finanzas"|"contenido"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "adjunto_tipo": ["factura", "certificado", "extracto"],"ambito": ["personal", "negocio"],"categoria_clase": ["gasto", "ingreso"],"categoria_tipo": ["fijo", "variable"],"comprobante_estado": ["procesando", "registrado", "soporte", "por_revisar", "descartado", "error"],"cuenta_tipo": ["banco", "efectivo", "tarjeta", "billetera"],"frecuencia": ["semanal", "quincenal", "mensual", "bimestral", "trimestral", "semestral", "anual"],"meta_tipo": ["presupuesto", "meta"],"mov_estado": ["confirmado", "programado"],"mov_origen": ["manual", "importacion", "recurrente", "ocr", "whatsapp", "banco"],"mov_tipo": ["ingreso", "gasto", "transferencia"],"periodo": ["mensual", "anual", "unico"],"permiso_staff": ["ver_hogares", "ver_finanzas", "usuarios", "tickets", "cobros", "planes", "parametros", "campanas", "contenido_app", "equipo", "exportar", "sistema", "auditoria"],"repeticion": ["una_vez", "mensual", "anual"],"rol_miembro": ["admin", "editor", "contador", "familiar"],"rol_staff": ["superadmin", "soporte", "finanzas", "contenido"]
          }
        }
} as const
