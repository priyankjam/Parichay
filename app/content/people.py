"""Fictional people for the sample pictures and text on the guide pages."""
from app.models.catalog import SECTIONS, empty_profile

# Each answer is (English, Hindi). A single value is the same in both.
PEOPLE = {
    'rohan': dict(gender='male', personal=dict(name=('Rohan Joshi', 'रोहन जोशी'), age='29', height=('5 ft 9 in', '5 फ़ीट 9 इंच'), city=('Jaipur, Rajasthan', 'जयपुर, राजस्थान'), motherTongue=('Hindi', 'हिन्दी'), maritalStatus=('Never married', 'अविवाहित')),
                  astrology=dict(birthDate='1997-08-12', birthTime='07:40', birthPlace=('Ajmer, Rajasthan', 'अजमेर, राजस्थान'), rashi=('Vrishchik (Scorpio)', 'वृश्चिक'), nakshatra=('Anuradha', 'अनुराधा'), manglik=('No', 'नहीं')),
                  culture=dict(religion=('Hindu', 'हिन्दू'), gotra=('Bharadwaj', 'भारद्वाज')), education=dict(degree=('B.Com, CA', 'बी.कॉम., सीए')), career=dict(role=('Chartered accountant', 'चार्टर्ड अकाउंटेंट'), company=('Own practice', 'अपना कार्यालय'), location=('Jaipur', 'जयपुर')),
                  family=dict(father=('Mahesh Joshi · Bank manager (retired)', 'महेश जोशी · सेवानिवृत्त बैंक मैनेजर'), mother=('Rekha Joshi · Homemaker', 'रेखा जोशी · गृहिणी'), siblings=('1 sister (married)', '1 बहन (विवाहित)'))),
    'kavya': dict(gender='female', personal=dict(name=('Kavya Agrawal', 'काव्या अग्रवाल'), age='27', height=('5 ft 4 in', '5 फ़ीट 4 इंच'), city=('Indore, Madhya Pradesh', 'इंदौर, मध्य प्रदेश'), motherTongue=('Hindi', 'हिन्दी'), maritalStatus=('Never married', 'अविवाहित')),
                  astrology=dict(birthDate='1999-03-21', birthTime='16:15', birthPlace=('Ujjain, Madhya Pradesh', 'उज्जैन, मध्य प्रदेश'), rashi=('Mithun (Gemini)', 'मिथुन'), nakshatra=('Mrigashira', 'मृगशिरा'), manglik=('No', 'नहीं')),
                  culture=dict(religion=('Hindu', 'हिन्दू'), gotra=('Garg', 'गर्ग')), education=dict(degree=('M.Sc., Physics', 'एम.एससी., भौतिकी'), institution=('A university in Indore', 'इंदौर का एक विश्वविद्यालय')), career=dict(role=('School teacher', 'स्कूल शिक्षिका'), location=('Indore', 'इंदौर')),
                  family=dict(father=('Sunil Agrawal · Cloth business', 'सुनील अग्रवाल · कपड़ों का व्यवसाय'), mother=('Archana Agrawal · Homemaker', 'अर्चना अग्रवाल · गृहिणी'), siblings=('1 brother', '1 भाई'))),
    'imran': dict(gender='male', personal=dict(name=('Imran Qureshi', 'इमरान क़ुरैशी'), age='30', height=('5 ft 10 in', '5 फ़ीट 10 इंच'), city=('Lucknow, Uttar Pradesh', 'लखनऊ, उत्तर प्रदेश'), motherTongue=('Urdu', 'उर्दू'), maritalStatus=('Never married', 'अविवाहित')),
                  culture=dict(religion=('Islam', 'इस्लाम'), community=('Sunni', 'सुन्नी')), education=dict(degree=('B.Tech, Civil Engineering', 'बी.टेक., सिविल इंजीनियरिंग')), career=dict(role=('Site engineer', 'साइट इंजीनियर'), company=('Construction company', 'निर्माण कंपनी'), location=('Lucknow', 'लखनऊ')),
                  family=dict(father=('Saleem Qureshi · Shop owner', 'सलीम क़ुरैशी · दुकानदार'), mother=('Nasreen Qureshi · Homemaker', 'नसरीन क़ुरैशी · गृहिणी'), siblings=('1 brother, 1 sister (married)', '1 भाई, 1 बहन (विवाहित)')),
                  partner=dict(preferences=('Someone kind who values family, faith and learning.', 'ऐसी साथी जो नेकदिल हों और परिवार, दीन और तालीम को अहमियत दें।'))),
    'sana': dict(gender='female', personal=dict(name=('Sana Ansari', 'सना अंसारी'), age='26', height=('5 ft 3 in', '5 फ़ीट 3 इंच'), city=('Bhopal, Madhya Pradesh', 'भोपाल, मध्य प्रदेश'), motherTongue=('Urdu', 'उर्दू'), maritalStatus=('Never married', 'अविवाहित')),
                 culture=dict(religion=('Islam', 'इस्लाम'), community=('Sunni', 'सुन्नी')), education=dict(degree=('B.Pharm', 'बी.फ़ार्मा')), career=dict(role=('Pharmacist', 'फ़ार्मासिस्ट'), company=('City hospital', 'शहर का अस्पताल'), location=('Bhopal', 'भोपाल')),
                 family=dict(father=('Rashid Ansari · Government employee', 'राशिद अंसारी · सरकारी कर्मचारी'), mother=('Shabana Ansari · Teacher', 'शबाना अंसारी · शिक्षिका'), siblings=('2 brothers', '2 भाई')),
                 partner=dict(preferences=('An educated, respectful person who supports my work.', 'पढ़े-लिखे और इज़्ज़त देने वाले साथी, जो मेरे काम का साथ दें।'))),
    'harpreet': dict(gender='male', personal=dict(name=('Harpreet Singh Gill', 'हरप्रीत सिंह गिल'), age='31', height=('6 ft 0 in', '6 फ़ीट 0 इंच'), city=('Ludhiana, Punjab', 'लुधियाना, पंजाब'), nativePlace=('Moga, Punjab', 'मोगा, पंजाब'), motherTongue=('Punjabi', 'पंजाबी'), maritalStatus=('Never married', 'अविवाहित')),
                     culture=dict(religion=('Sikh', 'सिख')), education=dict(degree=('B.Sc., Agriculture', 'बी.एससी., कृषि')), career=dict(role=('Farming and dairy business', 'खेती और डेयरी का व्यवसाय'), location=('Moga', 'मोगा')),
                     family=dict(father=('Balwinder Singh Gill · Farmer', 'बलविंदर सिंह गिल · किसान'), mother=('Kuldeep Kaur · Homemaker', 'कुलदीप कौर · गृहिणी'), siblings=('1 sister', '1 बहन')),
                     about=dict(introduction=('Amritdhari. I enjoy kirtan, hockey and time with family.', 'अमृतधारी। कीर्तन, हॉकी और परिवार के साथ समय बिताना पसंद है।'))),
    'simran': dict(gender='female', personal=dict(name=('Simran Kaur Sandhu', 'सिमरन कौर संधू'), age='28', height=('5 ft 5 in', '5 फ़ीट 5 इंच'), city=('Chandigarh', 'चंडीगढ़'), nativePlace=('Amritsar, Punjab', 'अमृतसर, पंजाब'), motherTongue=('Punjabi', 'पंजाबी'), maritalStatus=('Never married', 'अविवाहित')),
                   culture=dict(religion=('Sikh', 'सिख')), education=dict(degree=('B.Sc., Nursing', 'बी.एससी., नर्सिंग')), career=dict(role=('Staff nurse', 'स्टाफ़ नर्स'), company=('Private hospital', 'निजी अस्पताल'), location=('Chandigarh', 'चंडीगढ़')),
                   family=dict(father=('Gurmeet Singh Sandhu · Transport business', 'गुरमीत सिंह संधू · ट्रांसपोर्ट व्यवसाय'), mother=('Jasbir Kaur · Teacher', 'जसबीर कौर · शिक्षिका'), siblings=('1 brother (married)', '1 भाई (विवाहित)')),
                   about=dict(introduction=('Calm and cheerful. I enjoy cooking, long walks and seva at the gurdwara.', 'शांत और हँसमुख। खाना बनाना, लंबी सैर और गुरुद्वारे में सेवा पसंद है।'))),
    'nikhil': dict(gender='male', personal=dict(name=('Nikhil Verma', 'निखिल वर्मा'), age='28', height=('5 ft 8 in', '5 फ़ीट 8 इंच'), city=('Pune, Maharashtra', 'पुणे, महाराष्ट्र'), motherTongue=('Hindi', 'हिन्दी'), maritalStatus=('Never married', 'अविवाहित')),
                   education=dict(degree=('B.E., Computer Science', 'बी.ई., कंप्यूटर साइंस')), career=dict(role=('Software engineer', 'सॉफ़्टवेयर इंजीनियर'), location=('Pune', 'पुणे')),
                   family=dict(father=('Anil Verma · Railway employee', 'अनिल वर्मा · रेलवे कर्मचारी'), mother=('Sudha Verma · Homemaker', 'सुधा वर्मा · गृहिणी'), siblings=('1 brother', '1 भाई')),
                   about=dict(introduction=('I am easy-going, close to my family and happiest on a trek. I cook on Sundays and am learning the tabla.', 'मैं सहज स्वभाव का हूँ, परिवार के करीब हूँ और ट्रेकिंग मुझे बहुत पसंद है। रविवार को खाना बनाता हूँ और तबला सीख रहा हूँ।')),
                   partner=dict(preferences=('A caring partner who enjoys her work and wants to share decisions equally.', 'ऐसी साथी जो अपने काम से प्यार करें और हर फ़ैसला मिलकर लेना चाहें।'))),
    'meera': dict(gender='female', personal=dict(name=('Meera Nair', 'मीरा नायर'), age='27', height=('5 ft 3 in', '5 फ़ीट 3 इंच'), city=('Mumbai, Maharashtra', 'मुंबई, महाराष्ट्र'), nativePlace=('Thrissur, Kerala', 'त्रिशूर, केरल'), motherTongue=('Malayalam', 'मलयालम'), maritalStatus=('Never married', 'अविवाहित')),
                  education=dict(degree=('MBA, Human Resources', 'एमबीए, मानव संसाधन')), career=dict(role=('HR manager', 'एचआर मैनेजर'), location=('Mumbai', 'मुंबई')),
                  family=dict(father=('Suresh Nair · Marine engineer', 'सुरेश नायर · मरीन इंजीनियर'), mother=('Latha Nair · Dance teacher', 'लता नायर · नृत्य शिक्षिका'), siblings=('No siblings', 'कोई भाई-बहन नहीं')),
                  about=dict(introduction=('I am warm, organised and a little talkative. I dance Mohiniyattam, love old Hindi songs and plan every family holiday.', 'मैं मिलनसार और व्यवस्थित हूँ, और थोड़ी बातूनी भी। मोहिनीअट्टम करती हूँ, पुराने हिन्दी गाने पसंद हैं और घर की हर यात्रा की योजना मैं ही बनाती हूँ।')),
                  partner=dict(preferences=('Someone honest and good-humoured, who respects both families and my career.', 'ईमानदार और खुशमिज़ाज साथी, जो दोनों परिवारों और मेरे करियर का सम्मान करें।'))),
}
# Which design each person is pictured in; scripts/build_guide_art.py draws these.
PICTURES = {'rohan': ['figma-ganesha-maroon', 'craft-rama-heritage'], 'kavya': ['figma-ganesha-rose', 'craft-braj-krishna'],
            'imran': ['craft-nikah-nocturne', 'figma-slate-classic'], 'sana': ['craft-nikah-nocturne', 'figma-lavender-floral'],
            'harpreet': ['craft-phulkari-khanda', 'craft-sikh-phulkari'], 'simran': ['craft-phulkari-ik-onkar', 'craft-sikh-phulkari'],
            'nikhil': ['studio-classic', 'craft-modern-mono'], 'meera': ['craft-sage-botanical', 'figma-blossom']}


def profile(person, language):
    """The same answers as a person would type them into the form."""
    p, given = empty_profile(), PEOPLE[person]
    p.update(gender=given['gender'], language=language)
    for spec in SECTIONS:
        answers = {k: v if isinstance(v, str) else v[language == 'hi'] for k, v in given.get(spec['key'], {}).items()}
        if answers:
            p['sections'][spec['key']] = [answers] if spec.get('repeat') else answers
    return p


def name(person, language):
    return PEOPLE[person]['personal']['name'][language == 'hi']


def text(person, language):
    """The same person as titled rows of readable text."""
    from app.models.profile import Profile
    document = Profile.parse(profile(person, language)).document()
    return [(s['title'], [(r['label'], r['value']) for g in s['groups'] for r in g]) for s in document['sections']]
