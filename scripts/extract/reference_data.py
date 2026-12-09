"""
Reference dictionaries for Nigerian tertiary institutions, O'Level/UTME subjects,
Nigerian states, and course aliases.

Strict accuracy rules:
- Never conflate distinct subjects (e.g. Mathematics != Further Mathematics,
  English Language != Literature in English, Economics != Commerce,
  Physics != Basic Electricity, CRS != IRS).
- Never invent metadata for unverified institution codes.
"""

import re

NIGERIAN_STATES = [
    "Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue",
    "Borno", "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu",
    "FCT Abuja", "Gombe", "Imo", "Jigawa", "Kaduna", "Kano", "Katsina",
    "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo",
    "Osun", "Oyo", "Plateau", "Rivers", "Sokoto", "Taraba", "Yobe", "Zamfara",
]

STATE_ALIASES = {
    "abuja": "FCT Abuja",
    "fct": "FCT Abuja",
    "f.c.t": "FCT Abuja",
    "f.c.t.": "FCT Abuja",
    "federal capital territory": "FCT Abuja",
    "akwa-ibom": "Akwa Ibom",
    "cross-river": "Cross River",
    "nassarawa": "Nasarawa",
}


def detect_state_from_text(text: str) -> str:
    if not text:
        return "Not in supplied documents"
    lower = text.lower()
    for alias, canonical in STATE_ALIASES.items():
        if re.search(rf"\b{re.escape(alias)}\b", lower):
            return canonical
    for state in NIGERIAN_STATES:
        if state == "FCT Abuja":
            continue
        if re.search(rf"\b{re.escape(state.lower())}\b", lower):
            return state
    return "Not in supplied documents"


# Canonical O'Level & UTME Subjects with safe aliases (strictly distinct subjects remain separate)
SUBJECTS = [
    {"name": "English Language", "category": "Core", "aliases": ["Use of English", "English", "Eng. Language", "English Lang"]},
    {"name": "Mathematics", "category": "Core", "aliases": ["Maths", "General Mathematics", "Core Mathematics"]},
    {"name": "Further Mathematics", "category": "Science", "aliases": ["Further Maths", "Additional Mathematics", "Add. Maths"]},
    {"name": "Physics", "category": "Science", "aliases": ["Phys"]},
    {"name": "Chemistry", "category": "Science", "aliases": ["Chem"]},
    {"name": "Biology", "category": "Science", "aliases": ["Biol"]},
    {"name": "Agricultural Science", "category": "Science", "aliases": ["Agric Science", "Agric. Science", "Agriculture", "Agric"]},
    {"name": "Geography", "category": "Social Science", "aliases": ["Geog"]},
    {"name": "Economics", "category": "Social Science", "aliases": ["Econs"]},
    {"name": "Government", "category": "Social Science", "aliases": ["Govt"]},
    {"name": "Civic Education", "category": "Core", "aliases": ["Civics"]},
    {"name": "Literature in English", "category": "Arts", "aliases": ["Literature-in-English", "English Literature", "Lit in English", "Lit. in English", "Literature"]},
    {"name": "History", "category": "Arts", "aliases": ["Hist"]},
    {"name": "Christian Religious Studies", "category": "Arts", "aliases": ["CRS", "CRK", "Christian Religious Knowledge", "C.R.S", "C.R.K"]},
    {"name": "Islamic Religious Studies", "category": "Arts", "aliases": ["IRS", "IRK", "Islamic Studies", "Islamic Religious Knowledge", "I.R.S", "I.R.K"]},
    {"name": "Commerce", "category": "Commercial", "aliases": ["Comm"]},
    {"name": "Financial Accounting", "category": "Commercial", "aliases": ["Principles of Accounts", "Accounting", "Accounts", "Book Keeping", "Book-Keeping", "Principles of Account"]},
    {"name": "Marketing", "category": "Commercial", "aliases": ["Salesmanship"]},
    {"name": "Office Practice", "category": "Commercial", "aliases": ["Secretarial Studies", "Shorthand", "Typewriting"]},
    {"name": "Insurance", "category": "Commercial", "aliases": []},
    {"name": "Store Management", "category": "Commercial", "aliases": ["Store Keeping"]},
    {"name": "Business Studies", "category": "Commercial", "aliases": ["Business Methods", "Business Management"]},
    {"name": "Computer Studies", "category": "Technical", "aliases": ["Computer Science", "ICT", "Information and Communication Technology"]},
    {"name": "Data Processing", "category": "Technical", "aliases": ["Data Processing/ICT"]},
    {"name": "Technical Drawing", "category": "Technical", "aliases": ["Engineering Drawing", "Applied Electricity/Technical Drawing"]},
    {"name": "Basic Electricity", "category": "Technical", "aliases": ["Applied Electricity", "Electrical Installation", "Basic Electronics"]},
    {"name": "Auto Mechanics", "category": "Technical", "aliases": ["Auto-Mechanics", "Motor Vehicle Mechanics"]},
    {"name": "Metalwork", "category": "Technical", "aliases": ["Metal Work"]},
    {"name": "Woodwork", "category": "Technical", "aliases": ["Wood Work", "Carpentry and Joinery"]},
    {"name": "Building Construction", "category": "Technical", "aliases": ["Blocklaying", "Bricklaying"]},
    {"name": "Visual Arts", "category": "Arts", "aliases": ["Fine Art", "Fine Arts", "Fine and Applied Arts", "Applied Arts"]},
    {"name": "Music", "category": "Arts", "aliases": []},
    {"name": "French", "category": "Languages", "aliases": ["French Language"]},
    {"name": "Arabic", "category": "Languages", "aliases": ["Arabic Language"]},
    {"name": "Hausa", "category": "Languages", "aliases": ["Hausa Language"]},
    {"name": "Igbo", "category": "Languages", "aliases": ["Igbo Language"]},
    {"name": "Yoruba", "category": "Languages", "aliases": ["Yoruba Language"]},
    {"name": "Efik", "category": "Languages", "aliases": ["Efik Language"]},
    {"name": "Ibibio", "category": "Languages", "aliases": ["Ibibio Language"]},
    {"name": "Edo", "category": "Languages", "aliases": ["Edo Language"]},
    {"name": "Food and Nutrition", "category": "Vocational", "aliases": ["Foods and Nutrition", "Food & Nutrition", "Catering Craft Practice", "Catering Craft"]},
    {"name": "Home Management", "category": "Vocational", "aliases": ["Home Economics", "Clothing and Textiles"]},
    {"name": "Health Science", "category": "Science", "aliases": ["Health Education"]},
    {"name": "Physical Education", "category": "Vocational", "aliases": ["Physical and Health Education", "PHE"]},
    {"name": "Fisheries", "category": "Vocational", "aliases": ["Fishery"]},
    {"name": "Animal Husbandry", "category": "Vocational", "aliases": []},
    {"name": "Statistics", "category": "Science", "aliases": ["Additional Statistics"]},
    {"name": "Tourism", "category": "Vocational", "aliases": ["Hospitality"]},
    {"name": "Photography", "category": "Vocational", "aliases": []},
    {"name": "Garment Making", "category": "Vocational", "aliases": ["Dyeing and Bleaching", "Textiles"]},
]

# Build longest-first regex lookup for subject matching
SUBJECT_ALIAS_MAP: dict[str, str] = {}
for _s in SUBJECTS:
    SUBJECT_ALIAS_MAP[_s["name"].lower()] = _s["name"]
    for _a in _s["aliases"]:
        SUBJECT_ALIAS_MAP[_a.lower()] = _s["name"]

SORTED_SUBJECT_TERMS = sorted(SUBJECT_ALIAS_MAP.keys(), key=len, reverse=True)

# Authoritative Nigerian University lookup for official JAMB brochure abbreviations.
# Format: CODE -> (Full Name, Institution Type, Ownership, State, Location, Website)
UNIVERSITY_DIRECTORY = {
    # Federal Universities
    "ABU": ("Ahmadu Bello University, Zaria", "University", "Federal", "Kaduna", "Zaria, Kaduna State", "https://abu.edu.ng"),
    "ABUJA": ("University of Abuja", "University", "Federal", "FCT Abuja", "Gwagwalada, FCT Abuja", "https://uniabuja.edu.ng"),
    "AFIT-DEG": ("Air Force Institute of Technology, Kaduna (Degree)", "University", "Federal", "Kaduna", "Kaduna, Kaduna State", "https://afit.edu.ng"),
    "ATBU": ("Abubakar Tafawa Balewa University, Bauchi", "University", "Federal", "Bauchi", "Bauchi, Bauchi State", "https://atbu.edu.ng"),
    "BAUCHI": ("Abubakar Tafawa Balewa University, Bauchi", "University", "Federal", "Bauchi", "Bauchi, Bauchi State", "https://atbu.edu.ng"),
    "BAYERO": ("Bayero University, Kano", "University", "Federal", "Kano", "Kano, Kano State", "https://buk.edu.ng"),
    "BENIN": ("University of Benin", "University", "Federal", "Edo", "Benin City, Edo State", "https://uniben.edu"),
    "CALABAR": ("University of Calabar", "University", "Federal", "Cross River", "Calabar, Cross River State", "https://unical.edu.ng"),
    "FED-DUTSE": ("Federal University, Dutse", "University", "Federal", "Jigawa", "Dutse, Jigawa State", "https://fud.edu.ng"),
    "FED-DUTSINMA": ("Federal University, Dutsin-Ma", "University", "Federal", "Katsina", "Dutsin-Ma, Katsina State", "https://fudutsinma.edu.ng"),
    "FED-GASHUA": ("Federal University, Gashua", "University", "Federal", "Yobe", "Gashua, Yobe State", "https://fugashua.edu.ng"),
    "FED-GUSAU": ("Federal University, Gusau", "University", "Federal", "Zamfara", "Gusau, Zamfara State", "https://fugusau.edu.ng"),
    "FED-KASHERE": ("Federal University of Kashere", "University", "Federal", "Gombe", "Kashere, Gombe State", "https://fukashere.edu.ng"),
    "FED-KEBBI": ("Federal University, Birnin Kebbi", "University", "Federal", "Kebbi", "Birnin Kebbi, Kebbi State", "https://fubk.edu.ng"),
    "FED-LAFIA": ("Federal University of Lafia", "University", "Federal", "Nasarawa", "Lafia, Nasarawa State", "https://fulafia.edu.ng"),
    "FED-LOKOJA": ("Federal University, Lokoja", "University", "Federal", "Kogi", "Lokoja, Kogi State", "https://fulokoja.edu.ng"),
    "FED-NDUFU": ("Alex Ekwueme Federal University, Ndufu-Alike", "University", "Federal", "Ebonyi", "Ndufu-Alike, Ebonyi State", "https://funai.edu.ng"),
    "FED-OTUOKE": ("Federal University, Otuoke", "University", "Federal", "Bayelsa", "Otuoke, Bayelsa State", "https://fuotuoke.edu.ng"),
    "FED-OYE EKITI": ("Federal University, Oye-Ekiti", "University", "Federal", "Ekiti", "Oye-Ekiti, Ekiti State", "https://fuoye.edu.ng"),
    "FED-WUKARI": ("Federal University, Wukari", "University", "Federal", "Taraba", "Wukari, Taraba State", "https://fuwukari.edu.ng"),
    "FUPRE": ("Federal University of Petroleum Resources, Effurun", "University", "Federal", "Delta", "Effurun, Delta State", "https://fupre.edu.ng"),
    "FUTA": ("Federal University of Technology, Akure", "University", "Federal", "Ondo", "Akure, Ondo State", "https://futa.edu.ng"),
    "FUTO": ("Federal University of Technology, Owerri", "University", "Federal", "Imo", "Owerri, Imo State", "https://futo.edu.ng"),
    "FUNAAB": ("Federal University of Agriculture, Abeokuta", "University", "Federal", "Ogun", "Abeokuta, Ogun State", "https://funaab.edu.ng"),
    "ABEOKUTA": ("Federal University of Agriculture, Abeokuta", "University", "Federal", "Ogun", "Abeokuta, Ogun State", "https://funaab.edu.ng"),
    "IBADAN": ("University of Ibadan", "University", "Federal", "Oyo", "Ibadan, Oyo State", "https://ui.edu.ng"),
    "ILORIN": ("University of Ilorin", "University", "Federal", "Kwara", "Ilorin, Kwara State", "https://unilorin.edu.ng"),
    "JOS": ("University of Jos", "University", "Federal", "Plateau", "Jos, Plateau State", "https://unijos.edu.ng"),
    "LAGOS": ("University of Lagos", "University", "Federal", "Lagos", "Akoka, Lagos State", "https://unilag.edu.ng"),
    "MAIDUGURI": ("University of Maiduguri", "University", "Federal", "Borno", "Maiduguri, Borno State", "https://unimaid.edu.ng"),
    "MAKURDI": ("Joseph Sarwuan Tarka University, Makurdi", "University", "Federal", "Benue", "Makurdi, Benue State", "https://uam.edu.ng"),
    "MAUTY": ("Modibbo Adama University, Yola", "University", "Federal", "Adamawa", "Yola, Adamawa State", "https://mau.edu.ng"),
    "MINNA": ("Federal University of Technology, Minna", "University", "Federal", "Niger", "Minna, Niger State", "https://futminna.edu.ng"),
    "FUTMINNA": ("Federal University of Technology, Minna", "University", "Federal", "Niger", "Minna, Niger State", "https://futminna.edu.ng"),
    "NDA": ("Nigerian Defence Academy, Kaduna", "University", "Federal", "Kaduna", "Kaduna, Kaduna State", "https://nda.edu.ng"),
    "NMU": ("Nigeria Maritime University, Okerenkoko", "University", "Federal", "Delta", "Okerenkoko, Delta State", "https://nmu.edu.ng"),
    "OAU": ("Obafemi Awolowo University, Ile-Ife", "University", "Federal", "Osun", "Ile-Ife, Osun State", "https://oauife.edu.ng"),
    "PHC": ("University of Port Harcourt", "University", "Federal", "Rivers", "Port Harcourt, Rivers State", "https://uniport.edu.ng"),
    "POL-ACAD": ("Nigeria Police Academy, Wudil", "University", "Federal", "Kano", "Wudil, Kano State", "https://polac.edu.ng"),
    "UDU": ("Usmanu Danfodiyo University, Sokoto", "University", "Federal", "Sokoto", "Sokoto, Sokoto State", "https://udusok.edu.ng"),
    "UMUDIKE": ("Michael Okpara University of Agriculture, Umudike", "University", "Federal", "Abia", "Umudike, Abia State", "https://mouau.edu.ng"),
    "UNIZIK": ("Nnamdi Azikiwe University, Awka", "University", "Federal", "Anambra", "Awka, Anambra State", "https://unizik.edu.ng"),
    "UNN": ("University of Nigeria, Nsukka", "University", "Federal", "Enugu", "Nsukka, Enugu State", "https://unn.edu.ng"),
    "UYO": ("University of Uyo", "University", "Federal", "Akwa Ibom", "Uyo, Akwa Ibom State", "https://uniuyo.edu.ng"),
    "NAUB": ("Nigerian Army University, Biu", "University", "Federal", "Borno", "Biu, Borno State", "https://naub.edu.ng"),
    "FUK": ("Federal University of Kashere", "University", "Federal", "Gombe", "Kashere, Gombe State", "https://fukashere.edu.ng"),
    "FUHSA": ("Federal University of Health Sciences, Azare", "University", "Federal", "Bauchi", "Azare, Bauchi State", "https://fuhsa.edu.ng"),
    "FUHSI": ("Federal University of Health Sciences, Ila-Orangun", "University", "Federal", "Osun", "Ila-Orangun, Osun State", "https://fuhsi.edu.ng"),
    "FUHSO": ("Federal University of Health Sciences, Otukpo", "University", "Federal", "Benue", "Otukpo, Benue State", "https://fuhso.edu.ng"),
    "FUTB": ("Federal University of Technology, Babura", "University", "Federal", "Jigawa", "Babura, Jigawa State", "https://futb.edu.ng"),
    "FUTIA": ("Federal University of Technology, Ikot Abasi", "University", "Federal", "Akwa Ibom", "Ikot Abasi, Akwa Ibom State", "https://futia.edu.ng"),
    "FUAZ": ("Federal University of Agriculture, Zuru", "University", "Federal", "Kebbi", "Zuru, Kebbi State", "https://fuaz.edu.ng"),
    "NOUN": ("National Open University of Nigeria", "University", "Federal", "FCT Abuja", "Abuja, FCT Abuja", "https://nou.edu.ng"),
    "ADEYEMI-DEG": ("Adeyemi Federal University of Education, Ondo", "University", "Federal", "Ondo", "Ondo, Ondo State", "https://afued.edu.ng"),
    "ALVAN-DEG": ("Alvan Ikoku Federal University of Education, Owerri", "University", "Federal", "Imo", "Owerri, Imo State", "https://alvanikoku.edu.ng"),

    # State Universities
    "AAU": ("Ambrose Alli University, Ekpoma", "University", "State", "Edo", "Ekpoma, Edo State", "https://aauekpoma.edu.ng"),
    "AAUA": ("Adekunle Ajasin University, Akungba-Akoko", "University", "State", "Ondo", "Akungba-Akoko, Ondo State", "https://aaua.edu.ng"),
    "ABSU": ("Abia State University, Uturu", "University", "State", "Abia", "Uturu, Abia State", "https://abiastateuniversity.edu.ng"),
    "ADSU": ("Adamawa State University, Mubi", "University", "State", "Adamawa", "Mubi, Adamawa State", "https://adsu.edu.ng"),
    "AKSU": ("Akwa Ibom State University, Ikot Akpaden", "University", "State", "Akwa Ibom", "Ikot Akpaden, Akwa Ibom State", "https://aksu.edu.ng"),
    "BASU": ("Bauchi State University, Gadau", "University", "State", "Bauchi", "Gadau, Bauchi State", "https://basug.edu.ng"),
    "BMU": ("Bayelsa Medical University, Yenagoa", "University", "State", "Bayelsa", "Yenagoa, Bayelsa State", "https://bmu.edu.ng"),
    "BOSU": ("Borno State University, Maiduguri", "University", "State", "Borno", "Maiduguri, Borno State", "https://bosu.edu.ng"),
    "BOUEDST": ("Bamidele Olumilua University of Education, Science and Technology, Ikere-Ekiti", "University", "State", "Ekiti", "Ikere-Ekiti, Ekiti State", "https://bouesti.edu.ng"),
    "BSU": ("Benue State University, Makurdi", "University", "State", "Benue", "Makurdi, Benue State", "https://bsum.edu.ng"),
    "COOU": ("Chukwuemeka Odumegwu Ojukwu University, Uli", "University", "State", "Anambra", "Uli, Anambra State", "https://coou.edu.ng"),
    "CRUTECH": ("University of Cross River State, Calabar", "University", "State", "Cross River", "Calabar, Cross River State", "https://unicross.edu.ng"),
    "UNICROSS": ("University of Cross River State, Calabar", "University", "State", "Cross River", "Calabar, Cross River State", "https://unicross.edu.ng"),
    "CUSTECH": ("Confluence University of Science and Technology, Osara", "University", "State", "Kogi", "Osara, Kogi State", "https://custech.edu.ng"),
    "DELSU": ("Delta State University, Abraka", "University", "State", "Delta", "Abraka, Delta State", "https://delsu.edu.ng"),
    "DELSUT": ("Delta State University of Science and Technology, Ozoro", "University", "State", "Delta", "Ozoro, Delta State", "https://dsust.edu.ng"),
    "DOU": ("Dennis Osadebay University, Asaba", "University", "State", "Delta", "Asaba, Delta State", "https://dou.edu.ng"),
    "EBSU": ("Ebonyi State University, Abakaliki", "University", "State", "Ebonyi", "Abakaliki, Ebonyi State", "https://ebsu.edu.ng"),
    "EDSU": ("Edo State University, Uzairue", "University", "State", "Edo", "Uzairue, Edo State", "https://edouniversity.edu.ng"),
    "EKSU": ("Ekiti State University, Ado-Ekiti", "University", "State", "Ekiti", "Ado-Ekiti, Ekiti State", "https://eksu.edu.ng"),
    "ESUTECH": ("Enugu State University of Science and Technology, Enugu", "University", "State", "Enugu", "Enugu, Enugu State", "https://esut.edu.ng"),
    "ESUT": ("Enugu State University of Science and Technology, Enugu", "University", "State", "Enugu", "Enugu, Enugu State", "https://esut.edu.ng"),
    "GSU": ("Gombe State University, Gombe", "University", "State", "Gombe", "Gombe, Gombe State", "https://gsu.edu.ng"),
    "GSUST": ("Gombe State University of Science and Technology, Kumo", "University", "State", "Gombe", "Kumo, Gombe State", ""),
    "IAUED": ("Ignatius Ajuru University of Education, Rumuolumeni", "University", "State", "Rivers", "Port Harcourt, Rivers State", "https://iaue.edu.ng"),
    "IMSU": ("Imo State University, Owerri", "University", "State", "Imo", "Owerri, Imo State", "https://imsu.edu.ng"),
    "KADUNA": ("Kaduna State University, Kaduna", "University", "State", "Kaduna", "Kaduna, Kaduna State", "https://kasu.edu.ng"),
    "KASU": ("Kaduna State University, Kaduna", "University", "State", "Kaduna", "Kaduna, Kaduna State", "https://kasu.edu.ng"),
    "KSU": ("Prince Abubakar Audu University, Anyigba", "University", "State", "Kogi", "Anyigba, Kogi State", "https://paau.edu.ng"),
    "PAAU": ("Prince Abubakar Audu University, Anyigba", "University", "State", "Kogi", "Anyigba, Kogi State", "https://paau.edu.ng"),
    "KSUSTA": ("Kebbi State University of Science and Technology, Aliero", "University", "State", "Kebbi", "Aliero, Kebbi State", "https://ksusta.edu.ng"),
    "KUST": ("Aliko Dangote University of Science and Technology, Wudil", "University", "State", "Kano", "Wudil, Kano State", "https://kustwudil.edu.ng"),
    "KWASU": ("Kwara State University, Malete", "University", "State", "Kwara", "Malete, Kwara State", "https://kwasu.edu.ng"),
    "LAPAI": ("Ibrahim Badamasi Babangida University, Lapai", "University", "State", "Niger", "Lapai, Niger State", "https://ibbu.edu.ng"),
    "LASU": ("Lagos State University, Ojo", "University", "State", "Lagos", "Ojo, Lagos State", "https://lasu.edu.ng"),
    "LASUED": ("Lagos State University of Education, Oto/Ijanikin", "University", "State", "Lagos", "Ijanikin, Lagos State", "https://lasued.edu.ng"),
    "LASUSTECH": ("Lagos State University of Science and Technology, Ikorodu", "University", "State", "Lagos", "Ikorodu, Lagos State", "https://lasustech.edu.ng"),
    "LAUTECH": ("Ladoke Akintola University of Technology, Ogbomoso", "University", "State", "Oyo", "Ogbomoso, Oyo State", "https://lautech.edu.ng"),
    "MAITAMA": ("Yusuf Maitama Sule University, Kano", "University", "State", "Kano", "Kano, Kano State", "https://yumsuk.edu.ng"),
    "NASARAWA": ("Nasarawa State University, Keffi", "University", "State", "Nasarawa", "Keffi, Nasarawa State", "https://nsuk.edu.ng"),
    "NSUK": ("Nasarawa State University, Keffi", "University", "State", "Nasarawa", "Keffi, Nasarawa State", "https://nsuk.edu.ng"),
    "NDU": ("Niger Delta University, Wilberforce Island", "University", "State", "Bayelsa", "Amassoma, Bayelsa State", "https://ndu.edu.ng"),
    "OOU": ("Olabisi Onabanjo University, Ago-Iwoye", "University", "State", "Ogun", "Ago-Iwoye, Ogun State", "https://oouagoiwoye.edu.ng"),
    "OAUSTECH": ("Olusegun Agagu University of Science and Technology, Okitipupa", "University", "State", "Ondo", "Okitipupa, Ondo State", "https://oaustech.edu.ng"),
    "OSUSTECH": ("Olusegun Agagu University of Science and Technology, Okitipupa", "University", "State", "Ondo", "Okitipupa, Ondo State", "https://oaustech.edu.ng"),
    "PLASU": ("Plateau State University, Bokkos", "University", "State", "Plateau", "Bokkos, Plateau State", "https://plasu.edu.ng"),
    "RSU": ("Rivers State University, Port Harcourt", "University", "State", "Rivers", "Port Harcourt, Rivers State", "https://rsu.edu.ng"),
    "RSUST": ("Rivers State University, Port Harcourt", "University", "State", "Rivers", "Port Harcourt, Rivers State", "https://rsu.edu.ng"),
    "SLUK": ("Sule Lamido University, Kafin Hausa", "University", "State", "Jigawa", "Kafin Hausa, Jigawa State", "https://slu.edu.ng"),
    "SOSU": ("Sokoto State University, Sokoto", "University", "State", "Sokoto", "Sokoto, Sokoto State", "https://ssu.edu.ng"),
    "TASU": ("Taraba State University, Jalingo", "University", "State", "Taraba", "Jalingo, Taraba State", "https://tsuniversity.edu.ng"),
    "TSU": ("Taraba State University, Jalingo", "University", "State", "Taraba", "Jalingo, Taraba State", "https://tsuniversity.edu.ng"),
    "TASUED": ("Tai Solarin University of Education, Ijagun", "University", "State", "Ogun", "Ijagun, Ogun State", "https://tasued.edu.ng"),
    "TECH-U": ("First Technical University, Ibadan", "University", "State", "Oyo", "Ibadan, Oyo State", "https://tech-u.edu.ng"),
    "UMYU": ("Umaru Musa Yar'adua University, Katsina", "University", "State", "Katsina", "Katsina, Katsina State", "https://umyu.edu.ng"),
    "UNIDEL": ("University of Delta, Agbor", "University", "State", "Delta", "Agbor, Delta State", "https://unidel.edu.ng"),
    "UNILESA": ("University of Ilesa", "University", "State", "Osun", "Ilesa, Osun State", "https://unilesa.edu.ng"),
    "UNIMED": ("University of Medical Sciences, Ondo", "University", "State", "Ondo", "Ondo, Ondo State", "https://unimed.edu.ng"),
    "UNIOSUN": ("Osun State University, Osogbo", "University", "State", "Osun", "Osogbo, Osun State", "https://uniosun.edu.ng"),
    "YSU": ("Yobe State University, Damaturu", "University", "State", "Yobe", "Damaturu, Yobe State", "https://ysu.edu.ng"),
    "ZAMFARA": ("Zamfara State University, Talata Mafara", "University", "State", "Zamfara", "Talata Mafara, Zamfara State", "https://zamsu.edu.ng"),
    "KOMU": ("Kingsley Ozumba Mbadiwe University, Ideato", "University", "State", "Imo", "Ideato, Imo State", "https://komu.edu.ng"),
    "UAES": ("University of Agriculture and Environmental Sciences, Umuagwo", "University", "State", "Imo", "Umuagwo, Imo State", "https://uaes.edu.ng"),
    "UAT": ("University of Africa, Toru-Orua", "University", "State", "Bayelsa", "Toru-Orua, Bayelsa State", "https://uat.edu.ng"),
    "SUMAS": ("State University of Medical and Applied Sciences, Igbo-Eno", "University", "State", "Enugu", "Igbo-Eno, Enugu State", "https://sumas.edu.ng"),

    # Private Universities
    "ABUAD": ("Afe Babalola University, Ado-Ekiti", "University", "Private", "Ekiti", "Ado-Ekiti, Ekiti State", "https://abuad.edu.ng"),
    "ACHIEVERS": ("Achievers University, Owo", "University", "Private", "Ondo", "Owo, Ondo State", "https://achievers.edu.ng"),
    "ADELEKE": ("Adeleke University, Ede", "University", "Private", "Osun", "Ede, Osun State", "https://adelekeuniversity.edu.ng"),
    "ADUN": ("Admiralty University of Nigeria, Ibusa", "University", "Private", "Delta", "Ibusa, Delta State", "https://adun.edu.ng"),
    "AJAYI": ("Ajayi Crowther University, Oyo", "University", "Private", "Oyo", "Oyo, Oyo State", "https://acu.edu.ng"),
    "AL-HIKMAH": ("Al-Hikmah University, Ilorin", "University", "Private", "Kwara", "Ilorin, Kwara State", "https://alhikmahuniversity.edu.ng"),
    "AL-QALAM": ("Al-Qalam University, Katsina", "University", "Private", "Katsina", "Katsina, Katsina State", "https://auk.edu.ng"),
    "ANCHOR-UNI": ("Anchor University, Lagos", "University", "Private", "Lagos", "Ayobo, Lagos State", "https://aul.edu.ng"),
    "ARTHUR-JARVIS": ("Arthur Jarvis University, Akpabuyo", "University", "Private", "Cross River", "Akpabuyo, Cross River State", "https://arthurjarvisuniversity.edu.ng"),
    "ATIBA": ("Atiba University, Oyo", "University", "Private", "Oyo", "Oyo, Oyo State", "https://atibauniversity.edu.ng"),
    "AUN": ("American University of Nigeria, Yola", "University", "Private", "Adamawa", "Yola, Adamawa State", "https://aun.edu.ng"),
    "AUGUSTINE": ("Augustine University, Ilara", "University", "Private", "Lagos", "Ilara-Epe, Lagos State", "https://augustineuniversity.edu.ng"),
    "BABCOCK": ("Babcock University, Ilishan-Remo", "University", "Private", "Ogun", "Ilishan-Remo, Ogun State", "https://babcock.edu.ng"),
    "BAZE": ("Baze University, Abuja", "University", "Private", "FCT Abuja", "Abuja, FCT Abuja", "https://bazeuniversity.edu.ng"),
    "BELLS": ("Bells University of Technology, Ota", "University", "Private", "Ogun", "Ota, Ogun State", "https://bellsuniversity.edu.ng"),
    "BINGHAM": ("Bingham University, Karu", "University", "Private", "Nasarawa", "Karu, Nasarawa State", "https://binghamuni.edu.ng"),
    "BIU": ("Benson Idahosa University, Benin City", "University", "Private", "Edo", "Benin City, Edo State", "https://biu.edu.ng"),
    "BOWEN": ("Bowen University, Iwo", "University", "Private", "Osun", "Iwo, Osun State", "https://bowen.edu.ng"),
    "CALEB": ("Caleb University, Imota", "University", "Private", "Lagos", "Imota, Lagos State", "https://calebuniversity.edu.ng"),
    "CARITAS": ("Caritas University, Amorji-Nike", "University", "Private", "Enugu", "Enugu, Enugu State", "https://caritasuni.edu.ng"),
    "CHRISLAND": ("Chrisland University, Abeokuta", "University", "Private", "Ogun", "Abeokuta, Ogun State", "https://chrislanduniversity.edu.ng"),
    "CHRISTOPHER": ("Christopher University, Mowe", "University", "Private", "Ogun", "Mowe, Ogun State", "https://christopheruniversity.edu.ng"),
    "CLIFFORD": ("Clifford University, Owerrinta", "University", "Private", "Abia", "Owerrinta, Abia State", "https://clifforduni.edu.ng"),
    "COAL-CITY": ("Coal City University, Enugu", "University", "Private", "Enugu", "Enugu, Enugu State", "https://ccu.edu.ng"),
    "COVENANT": ("Covenant University, Ota", "University", "Private", "Ogun", "Ota, Ogun State", "https://covenantuniversity.edu.ng"),
    "CRAWFORD": ("Crawford University, Igbesa", "University", "Private", "Ogun", "Igbesa, Ogun State", "https://crawforduniversity.edu.ng"),
    "CRESCENT": ("Crescent University, Abeokuta", "University", "Private", "Ogun", "Abeokuta, Ogun State", "https://cuab.edu.ng"),
    "CROWN-HILL": ("Crown-Hill University, Eiyenkorin", "University", "Private", "Kwara", "Ilorin, Kwara State", "https://crownhilluniversity.edu.ng"),
    "DOMINICAN-UNI": ("Dominican University, Ibadan", "University", "Private", "Oyo", "Ibadan, Oyo State", "https://dui.edu.ng"),
    "EDWIN CLARK": ("Edwin Clark University, Kiagbodo", "University", "Private", "Delta", "Kiagbodo, Delta State", "https://edwinclarkuniversity.edu.ng"),
    "ELIZADE": ("Elizade University, Ilara-Mokin", "University", "Private", "Ondo", "Ilara-Mokin, Ondo State", "https://elizadeuniversity.edu.ng"),
    "EVANGEL": ("Evangel University, Akaeze", "University", "Private", "Ebonyi", "Akaeze, Ebonyi State", "https://evangeluniversity.edu.ng"),
    "FOUNTAIN": ("Fountain University, Osogbo", "University", "Private", "Osun", "Osogbo, Osun State", "https://fuo.edu.ng"),
    "GODFREY": ("Godfrey Okoye University, Ugwuomu-Nike", "University", "Private", "Enugu", "Enugu, Enugu State", "https://gouni.edu.ng"),
    "GREGORY": ("Gregory University, Uturu", "University", "Private", "Abia", "Uturu, Abia State", "https://gregoryuniversityuturu.edu.ng"),
    "HALLMARK": ("Hallmark University, Ijebu-Itele", "University", "Private", "Ogun", "Ijebu-Itele, Ogun State", "https://hallmarkuniversity.edu.ng"),
    "HEZEKIAH": ("Hezekiah University, Umudi", "University", "Private", "Imo", "Umudi, Imo State", "https://hezekiah.edu.ng"),
    "IGBINEDION": ("Igbinedion University, Okada", "University", "Private", "Edo", "Okada, Edo State", "https://iuokada.edu.ng"),
    "JABU": ("Joseph Ayo Babalola University, Ikeji-Arakeji", "University", "Private", "Osun", "Ikeji-Arakeji, Osun State", "https://jabu.edu.ng"),
    "KINGS": ("Kings University, Ode-Omu", "University", "Private", "Osun", "Ode-Omu, Osun State", "https://kingsuniversity.edu.ng"),
    "KOLADAISI": ("KolaDaisi University, Ibadan", "University", "Private", "Oyo", "Ibadan, Oyo State", "https://koladaisiuniversity.edu.ng"),
    "KWARARAFA": ("Kwararafa University, Wukari", "University", "Private", "Taraba", "Wukari, Taraba State", "https://kwararafauniversity.edu.ng"),
    "LANDMARK": ("Landmark University, Omu-Aran", "University", "Private", "Kwara", "Omu-Aran, Kwara State", "https://lmu.edu.ng"),
    "LCU": ("Lead City University, Ibadan", "University", "Private", "Oyo", "Ibadan, Oyo State", "https://lcu.edu.ng"),
    "LEAD-CITY": ("Lead City University, Ibadan", "University", "Private", "Oyo", "Ibadan, Oyo State", "https://lcu.edu.ng"),
    "MADONNA": ("Madonna University, Okija", "University", "Private", "Anambra", "Okija, Anambra State", "https://madonnauniversity.edu.ng"),
    "MCPHERSON": ("McPherson University, Seriki Sotayo", "University", "Private", "Ogun", "Seriki Sotayo, Ogun State", "https://mcu.edu.ng"),
    "MC-PHERSON": ("McPherson University, Seriki Sotayo", "University", "Private", "Ogun", "Seriki Sotayo, Ogun State", "https://mcu.edu.ng"),
    "MOUNTAIN TOP": ("Mountain Top University, Makogi Oba", "University", "Private", "Ogun", "Makogi Oba, Ogun State", "https://mtu.edu.ng"),
    "MTU": ("Mountain Top University, Makogi Oba", "University", "Private", "Ogun", "Makogi Oba, Ogun State", "https://mtu.edu.ng"),
    "NILE": ("Nile University of Nigeria, Abuja", "University", "Private", "FCT Abuja", "Abuja, FCT Abuja", "https://nileuniversity.edu.ng"),
    "NOVENA": ("Novena University, Ogume", "University", "Private", "Delta", "Ogume, Delta State", "https://novenauniversity.edu.ng"),
    "OBONG": ("Obong University, Obong Ntak", "University", "Private", "Akwa Ibom", "Obong Ntak, Akwa Ibom State", "https://obonguniversity.edu.ng"),
    "ODUDUWA": ("Oduduwa University, Ipetumodu", "University", "Private", "Osun", "Ipetumodu, Osun State", "https://oduduwauniversity.edu.ng"),
    "PAMO": ("PAMO University of Medical Sciences, Port Harcourt", "University", "Private", "Rivers", "Port Harcourt, Rivers State", "https://pums.edu.ng"),
    "PAN-ATLANTIC": ("Pan-Atlantic University, Lagos", "University", "Private", "Lagos", "Ibeju-Lekki, Lagos State", "https://pau.edu.ng"),
    "PAU": ("Pan-Atlantic University, Lagos", "University", "Private", "Lagos", "Ibeju-Lekki, Lagos State", "https://pau.edu.ng"),
    "PAUL": ("Paul University, Awka", "University", "Private", "Anambra", "Awka, Anambra State", "https://pauluniversity.edu.ng"),
    "PRECIOUS": ("Precious Cornerstone University, Ibadan", "University", "Private", "Oyo", "Ibadan, Oyo State", "https://pcu.edu.ng"),
    "REDEEMERS": ("Redeemer's University, Ede", "University", "Private", "Osun", "Ede, Osun State", "https://run.edu.ng"),
    "RENAISSANCE": ("Renaissance University, Ugbawka", "University", "Private", "Enugu", "Ugbawka, Enugu State", "https://rnu.edu.ng"),
    "RHEMA": ("Rhema University, Aba", "University", "Private", "Abia", "Aba, Abia State", "https://rhemauniversity.edu.ng"),
    "RITMAN": ("Ritman University, Ikot Ekpene", "University", "Private", "Akwa Ibom", "Ikot Ekpene, Akwa Ibom State", "https://ritmanuniversity.edu.ng"),
    "SALEM": ("Salem University, Lokoja", "University", "Private", "Kogi", "Lokoja, Kogi State", "https://salemuniversity.edu.ng"),
    "SAU": ("Samuel Adegboyega University, Ogwa", "University", "Private", "Edo", "Ogwa, Edo State", "https://sau.edu.ng"),
    "SKYLINE": ("Skyline University Nigeria, Kano", "University", "Private", "Kano", "Kano, Kano State", "https://sun.edu.ng"),
    "SOUTHWESTERN": ("Southwestern University, Okun-Owa", "University", "Private", "Ogun", "Okun-Owa, Ogun State", "https://southwesternuniversity.edu.ng"),
    "SPIRITAN": ("Spiritan University, Nneochi", "University", "Private", "Abia", "Nneochi, Abia State", "https://spiritanuniversity.edu.ng"),
    "SUMMIT": ("Summit University, Offa", "University", "Private", "Kwara", "Offa, Kwara State", "https://summituniversity.edu.ng"),
    "TANSIAN": ("Tansian University, Umunya", "University", "Private", "Anambra", "Umunya, Anambra State", "https://tansianuniversity.edu.ng"),
    "TRINITY": ("Trinity University, Yaba", "University", "Private", "Lagos", "Yaba, Lagos State", "https://trinityuniversity.edu.ng"),
    "VERITAS": ("Veritas University, Abuja", "University", "Private", "FCT Abuja", "Bwari, FCT Abuja", "https://veritas.edu.ng"),
    "WELLSPRING": ("Wellspring University, Benin City", "University", "Private", "Edo", "Benin City, Edo State", "https://wellspringuniversity.edu.ng"),
    "WESLEYUNI": ("Wesley University, Ondo", "University", "Private", "Ondo", "Ondo, Ondo State", "https://wesleyuni.edu.ng"),
    "WESTERN-DEL": ("Western Delta University, Oghara", "University", "Private", "Delta", "Oghara, Delta State", "https://wdu.edu.ng"),
    "WIGWE": ("Wigwe University, Isiokpo", "University", "Private", "Rivers", "Isiokpo, Rivers State", "https://wigweuniversity.edu.ng"),
    "MUDIAME": ("Mudiame University, Irrua", "University", "Private", "Edo", "Irrua, Edo State", "https://mudiameuniversity.edu.ng"),
    "TOPMOST": ("Topfaith University, Mkpatak", "University", "Private", "Akwa Ibom", "Mkpatak, Akwa Ibom State", "https://topfaith.edu.ng"),
    "TOPFAITH": ("Topfaith University, Mkpatak", "University", "Private", "Akwa Ibom", "Mkpatak, Akwa Ibom State", "https://topfaith.edu.ng"),
    "NEWGATE": ("Newgate University, Minna", "University", "Private", "Niger", "Minna, Niger State", "https://newgateuniversityminna.edu.ng"),
    "MEWAR": ("Mewar International University, Masaka", "University", "Private", "Nasarawa", "Masaka, Nasarawa State", "https://miu.edu.ng"),
    "PHILOMATH": ("Philomath University, Kuje", "University", "Private", "FCT Abuja", "Kuje, FCT Abuja", "https://philomath.edu.ng"),
    "AVE-MARIA": ("Ave Maria University, Piyanko", "University", "Private", "Nasarawa", "Piyanko, Nasarawa State", "https://avemariauniversity.edu.ng"),
    "AL-ANSAR": ("Al-Ansar University, Maiduguri", "University", "Private", "Borno", "Maiduguri, Borno State", "https://aum.edu.ng"),
    "AL-ISTIQAMA": ("Al-Istiqama University, Sumaila", "University", "Private", "Kano", "Sumaila, Kano State", "https://ausu.edu.ng"),
    "MAAUN": ("Maryam Abacha American University of Nigeria, Kano", "University", "Private", "Kano", "Kano, Kano State", "https://maaun.edu.ng"),
    "JAMES-HOPE": ("James Hope University, Lekki", "University", "Private", "Lagos", "Lekki, Lagos State", "https://jhu.edu.ng"),
    "KHALIFA": ("Khalifa Isyaku Rabiu University, Kano", "University", "Private", "Kano", "Kano, Kano State", "https://khairun.edu.ng"),
    "THOMAS-ADEWUMI": ("Thomas Adewumi University, Oko", "University", "Private", "Kwara", "Oko, Kwara State", "https://tau.edu.ng"),
    "MARANATHA": ("Maranatha University, Mgbidi", "University", "Private", "Imo", "Mgbidi, Imo State", "https://maranathauniversity.edu.ng"),
    "GREENFIELD": ("Greenfield University, Kaduna", "University", "Private", "Kaduna", "Kaduna, Kaduna State", "https://gfu.edu.ng"),
    "HAVILLA": ("Havilla University, Nde-Ikom", "University", "Private", "Cross River", "Ikom, Cross River State", "https://havillauniversity.edu.ng"),
    "NOK": ("Nok University, Kachia", "University", "Private", "Kaduna", "Kachia, Kaduna State", ""),
    "CAPITAL-CITY": ("Capital City University, Kano", "University", "Private", "Kano", "Kano, Kano State", "https://ccuk.edu.ng"),
    "CLARETIAN": ("Claretian University of Nigeria, Nekede", "University", "Private", "Imo", "Nekede, Imo State", "https://claretianuniversity.edu.ng"),
    "AHMAN-PATEGI": ("Ahman Pategi University, Patigi", "University", "Private", "Kwara", "Patigi, Kwara State", "https://apu.edu.ng"),
    "APU": ("Ahman Pategi University, Patigi", "University", "Private", "Kwara", "Patigi, Kwara State", "https://apu.edu.ng"),
    "CUN": ("Caleb University, Imota", "University", "Private", "Lagos", "Imota, Lagos State", "https://calebuniversity.edu.ng"),
}

# Canonical course alias normalization (strictly safe equivalents only;
# published_title is ALWAYS preserved verbatim on institution_programmes).
COURSE_CANONICAL_MAP = {
    "ACCOUNTANCY": "Accounting",
    "ACCOUNTANCY / ACCOUNTING": "Accounting",
    "ACCOUNTANCY/FINANCE/ACCOUNTING": "Accounting",
    "COMPUTER SCIENCES": "Computer Science",
    "COMPUTER SCIENCE(S)": "Computer Science",
    "MEDICINE & SURGERY": "Medicine and Surgery",
    "MEDICINE AND SURGERY": "Medicine and Surgery",
    "NURSING / NURSING SCIENCE": "Nursing Science",
    "NURSING/NURSING SCIENCE": "Nursing Science",
    "NURSING": "Nursing Science",
    "MASS COMMUNICATION": "Mass Communication",
    "CIVIL LAW": "Law",
    "COMMON AND ISLAMIC LAW": "Common and Islamic Law",
    "BUSINESS ADMINISTRATION": "Business Administration",
    "BUSINESS ADMINISTRATION AND MANAGEMENT": "Business Administration and Management",
    "MECHANICAL ENGINEERING": "Mechanical Engineering",
    "ELECTRICAL /ELECTRONICS ENGINEERING": "Electrical and Electronics Engineering",
    "ELECTRICAL/ELECTRONICS ENGINEERING": "Electrical and Electronics Engineering",
    "ELECTRICAL AND ELECTRONICS ENGINEERING": "Electrical and Electronics Engineering",
    "ELECTRICAL ENGINEERING": "Electrical Engineering",
    "CIVIL ENGINEERING": "Civil Engineering",
    "CHEMICAL ENGINEERING": "Chemical Engineering",
    "COMPUTER ENGINEERING": "Computer Engineering",
    "AEROSPACE ENGINEERING": "Aerospace Engineering",
    "AERONAUTIC AND ASTRONAUTIC ENGINEERING": "Aerospace Engineering",
    "BIOLOGICAL SCIENCE(S)": "Biological Sciences",
    "MICROBIOLOGY": "Microbiology",
    "BIOCHEMISTRY": "Biochemistry",
    "PHARMACY": "Pharmacy",
    "ARCHITECTURE": "Architecture",
    "ECONOMICS": "Economics",
    "POLITICAL SCIENCE": "Political Science",
    "SOCIOLOGY": "Sociology",
    "PSYCHOLOGY": "Psychology",
    "PUBLIC ADMINISTRATION": "Public Administration",
    "BANKING AND FINANCE": "Banking and Finance",
    "ESTATE MANAGEMENT": "Estate Management",
    "QUANTITY SURVEYING": "Quantity Surveying",
    "URBAN AND REGIONAL PLANNING": "Urban and Regional Planning",
    "AGRICULTURAL ECONOMICS": "Agricultural Economics",
    "ANIMAL SCIENCE": "Animal Science",
    "CROP SCIENCE": "Crop Science",
    "SOIL SCIENCE": "Soil Science",
    "VETERINARY MEDICINE": "Veterinary Medicine",
    "ENGLISH LANGUAGE": "English Language",
    "ENGLISH AND LITERARY STUDIES": "English and Literary Studies",
    "HISTORY AND INTERNATIONAL STUDIES": "History and International Studies",
    "INTERNATIONAL RELATIONS": "International Relations",
    "MEDICAL LABORATORY SCIENCE": "Medical Laboratory Science",
    "PHYSIOTHERAPY": "Physiotherapy",
    "RADIOGRAPHY": "Radiography",
    "ANATOMY": "Anatomy",
    "PHYSIOLOGY": "Physiology",
    "DENTISTRY AND DENTAL SURGERY": "Dentistry and Dental Surgery",
    "SCIENCE LABORATORY TECHNOLOGY": "Science Laboratory Technology",
    "STATISTICS": "Statistics",
    "MATHEMATICS": "Mathematics",
    "PHYSICS": "Physics",
    "CHEMISTRY": "Chemistry",
    "GEOLOGY": "Geology",
    "INDUSTRIAL CHEMISTRY": "Industrial Chemistry",
    "SOFTWARE ENGINEERING": "Software Engineering",
    "CYBER SECURITY": "Cyber Security",
    "INFORMATION TECHNOLOGY": "Information Technology",
    "MECHATRONICS ENGINEERING": "Mechatronics Engineering",
    "PETROLEUM ENGINEERING": "Petroleum Engineering",
    "AGRICULTURAL ENGINEERING": "Agricultural Engineering",
    "FOOD SCIENCE AND TECHNOLOGY": "Food Science and Technology",
}


def normalize_course_name(raw_title: str) -> tuple[str, list[str]]:
    """
    Clean raw brochure course title into a standardized title while preserving aliases.
    """
    cleaned = re.sub(r"\s+", " ", raw_title).strip()
    cleaned = re.sub(r"\s*\(with options.*?\)$", "", cleaned, flags=re.IGNORECASE).strip()
    cleaned = cleaned.strip(" .:-")
    upper = cleaned.upper()
    if upper in COURSE_CANONICAL_MAP:
        canonical = COURSE_CANONICAL_MAP[upper]
        aliases = [cleaned] if cleaned.lower() != canonical.lower() else []
        return canonical, aliases
    # Title case preserving acronyms
    words = []
    acronyms = {"IT", "ICT", "ND", "HND", "NCE", "NID", "LLB", "MBBS", "B.SC", "B.A", "B.ED", "CRS", "IRS", "TV"}
    small = {"and", "of", "in", "with", "for", "to", "the", "on", "at", "by", "or"}
    for idx, w in enumerate(cleaned.split(" ")):
        wu = w.upper().strip("(),/")
        if wu in acronyms:
            words.append(w.upper())
        elif idx > 0 and w.lower() in small:
            words.append(w.lower())
        else:
            words.append(w.capitalize() if w.isupper() else w)
    canonical = " ".join(words)
    return canonical, []


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s or "item"
