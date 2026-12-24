import sys,zipfile
z=zipfile.ZipFile(sys.argv[1])
for i in z.infolist(): print(i.filename,i.file_size)
m=[i for i in z.infolist() if i.filename.lower().endswith(('.w3x','.w3m'))]
open(sys.argv[2],'wb').write(z.read(m[0]))
