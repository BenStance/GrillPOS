export const formatDate=(value:Date|string|number,locale='en-TZ',timeZone='Africa/Dar_es_Salaam')=>new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeZone}).format(new Date(value));
