
import type { FormField } from '~/components/formField_schema';
import type { CV } from '~/pages/cv/_cv_schema';
import { CV_TYPE, cvSchema } from '~/pages/cv/_cv_schema';
import { parse, safeParse } from 'valibot';
import { debounce } from '~~/tools/feedbacksUI';
import type { Sheet } from '~~/server/lib/sheet-models';

export class useCvMain {
  constructor() {
    this.read = useFetch<Sheet>(`/api/sheets/${this.id}`)
  }

  // Recupera l'ID dalla route
  router = useRouter()
  route = useRoute()
  id = this.route.params.id as string
  
  // Gestione modalità preview tramite query parameter
  isPreview = computed(() => 'preview' in this.route.query)
  
  GDPR_TEXT = 'Autorizzo il trattamento dei miei dati personali presenti nel CV ai sensi del Decreto Legislativo 30 giugno 2003, n. 196 "Codice in materia di protezione dei dati personali" e dell\'art. 13 del GDPR (Regolamento UE 2016/679).'

  read: any;
  sheet = computed<Sheet>(() => this.read.data.value)
}
