# Axonometric clinic, drawn in floor coordinates. x and y run along the two back walls.
from pathlib import Path
drawing=[]
add=drawing.append
def pt(x,y,z=0): return (320+x-y,89+.38*(x+y)-z)
def xy(point): return '%.2f,%.2f'%pt(*point)
def shape(points,fill,stroke='none',width=1,extra=''):
    tag='polygon' if fill!='none' else 'polyline'
    add(f'<{tag} fill="{fill}" stroke="{stroke}" stroke-width="{width}" points="{" ".join(map(xy,points))}" {extra}/>')
def line(points,color='#8db3db',width=1,extra=''):shape(points,'none',color,width,extra)
def block(x,y,w,d,h,shades,z=0):
    r=x+w;b=y+d;t=z+h
    shape([(x,b,z),(r,b,z),(r,b,t),(x,b,t)], shades[1])
    shape([(r,b,z),(r,y,z),(r,y,t),(r,b,t)], shades[2])
    shape([(x,y,t),(r,y,t),(r,b,t),(x,b,t)], shades[0])
def move(x,y,z=0,skew=0):
    a,b=pt(x,y,z)
    add(f'<g transform="matrix(1 {skew} 0 1 {a:.2f} {b:.2f})">')
def end():add('</g>')
def plant(x,y):
    move(x,y)
    add('''<ellipse rx="15" ry="5" fill="#12366b" opacity=".11"/><path d="M-10 -17L-7 0Q0 4 7 0L10 -17Z" fill="#abc7e7"/><path d="M-10 -17L-7 0Q-3 2 3 1L5 -17Z" fill="white"/><ellipse cy="-17" rx="10" ry="3.8" fill="#6795a8"/><path d="M0 -16Q-2 -47 -20 -45Q-21 -25 0 -16M0 -16Q19 -30 17 -48Q-2 -44 0 -16" fill="#179d89"/><path d="M0 -16Q-1 -36 -18 -31Q-10 -17 0 -16M0 -16Q20 -15 19 -30Q7 -32 0 -16M0 -18Q-14 -45 -3 -56Q8 -48 0 -18" fill="#43c8a4"/>''')
    end()
def floor_pos(u,v):
    total=(v-89)/.38
    diff=u-320
    return ((total+diff)/2,(total-diff)/2)
def person(x,y,c,style=0,vis=''):
    move(x,y)
    add(f'<g {vis}><ellipse rx="13" ry="4.6" cy="0" fill="#426399" opacity=".17"/><path d="M-4 -17V-2M4 -17V-2" stroke="#254574" stroke-width="5" stroke-linecap="round"/><path d="M-10 -16V-24A10 10 0 0 1 10 -24V-16Q0 -10 -10 -16Z" fill="{c}"/><path d="M-8 -25Q-11 -21 -10 -16M8 -25Q11 -21 10 -16" fill="none" stroke="{c}" stroke-width="4.5" stroke-linecap="round"/><circle r="8.4" cy="-36" fill="#ffcc9a"/>')
    hair=['#243d68','#86503c','#203358','#855139'][style%4]
    add(f'<path d="M-8 -32Q-15 -46 0 -46Q10 -46 9 -35Q4 -35 -1 -39Q-2 -34 -8 -32" fill="{hair}"/>')
    if style%2: add(f'<circle cx="-5" cy="-45" r="5" fill="{hair}"/>')
    add('<path d="M-.6 -34h.1m5 0h.1" stroke="#182e54" stroke-width="1.7" stroke-linecap="round"/>')
    if c=='white':add('<path d="M-3 -29L0 -21L3 -29" fill="#2375eb"/><path d="M-5 -29v4q0 4 5 4" stroke="#3772a1" fill="none"/>')
    end();end()
blue=['#559dff','#1c6ce1','#1656b9'];white=['#fff','#dbe9fd','#b3d0f5'];oak=['#ffda96','#efb66d','#d99344'];wall=['#c0dcff','#e1efff','#d5e8ff']
def pc(x,y,z):
    block(x,y,11,8,2,blue,z)
    block(x+4,y+3,3,3,7,blue,z+1)
    block(x-6,y+3,24,3,16,['#6691bf','#284d7e','#132e62'],z+6)
    block(x-4,y+6,20,.5,12,['#639fe6','#92c6ff','#6291d1'],z+8)
    for i in range(3):line([(x-1,y+7,z+17-i*3),(x+(11,7,9)[i],y+7,z+17-i*3)],'white',1.2)
def sign(x,y,z,label,color):
    move(x,y,z,.38)
    add(f'<rect x="-22" y="-12" width="44" height="24" rx="4" fill="{color}"/>')
    if label=='진료실':
        add('<path fill="#fff" d="M-3 -8h6v5h5v6H3v5h-6V3h-5v-6h5z"/>')
    else:
        add('<rect x="-11" y="-7" width="22" height="14" rx="2" fill="white"/><path stroke="#1e63ca" stroke-width="3" d="M-11 -2H11M-7 3H-1"/>')
    end()
add('''<svg class="ward" viewBox="0 0 640 344" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round"><defs><pattern id="floor" width="40" height="15.2" patternUnits="userSpaceOnUse"><path d="M0 0 L40 15.2 M40 0 L0 15.2" stroke="#94bde9" stroke-width=".55" opacity=".42"/></pattern></defs>''')
add('<g id="building">')
shape([(0,0,-20),(308,0,-20),(308,308,-20),(0,308,-20)],'#94b9e7','none',1,'opacity=".23"')
block(0,0,300,300,12,['#f9fcff','#aacdf8','#82b2e9'],-12)
shape([(0,0),(300,0),(300,300),(0,300)],'url(#floor)')
block(0,0,7,300,76,wall);block(0,0,300,7,76,wall)
block(0,0,7,300,3,blue,76);block(0,0,300,7,3,blue,76)
for y in (20,158,222):
    block(7,y,4,55,47,white,20)
    block(11,y+3,1,49,40,['#83bdfc','#fff','#98cfff'],23)
    for o in [4,17,30]:
        line([(13,y+o,25),(13,y+o+13,62)],'#c2e4ff',4)
    block(12,y+26,1,2,40,white,23);block(8,y-1,9,57,3,white,18)
# cabinet and posters
block(17,10,42,18,44,white)
for i in range(3):
    block(18,28,39,1,10,['#92b8e5','#f4f9ff','#c0dcfc'],i*13+2)
    block(31,29,11,2,2,blue,i*13+8)
sign(84,7,55,'진료실','#1e63ca')
block(134,4,6,83,66,wall);block(134,4,6,83,3,blue,66)
block(9,124,57,6,46,wall);block(9,124,57,6,3,blue,46)
block(115,124,25,6,46,wall);block(115,124,25,6,3,blue,46)
block(134,87,6,39,46,wall)
# exam desk
person(81,45,'white',1)
block(48,64,6,25,24,white);block(104,64,6,25,24,white)
block(46,62,66,29,4,white,24);pc(87,71,28)
block(53,75,14,10,1,blue,28)
block(75,96,21,15,13,blue);block(75,109,21,3,14,blue,13)
# clock
move(164,8,52,.38)
add('<circle r="12" fill="#fff" stroke="#5f91cd" stroke-width="2"/><path d="M0 -8V0L6 2" stroke="#234b84" fill="none" stroke-width="2"/>');end()
sign(224,8,54,'수납','#1e63ca')
plant(279,25)
def counter(x):
    person(x+25,43,'white',0)
    block(x,59,55,23,27,blue);block(x-1,57,57,27,5,white,27)
    pc(x+19,65,32)
    block(x+22,83,11,1,3,white,13);block(x+26,83,3,1,11,white,9)
counter(213)
# floor path
line([(90,147),(90,166),(204,166),(204,206),(204,287)],'#90b6e3',2.2,'stroke-dasharray="5 5"')
for x,y in [(141,166),(204,256)]:
    if x==141:shape([(x-6,y-6,1),(x+6,y,1),(x-6,y+6,1)],'#5998e3')
    else:shape([(x-6,y-6,1),(x,y+6,1),(x+6,y-6,1)],'#5998e3')
# waiting room seating
plant(25,152)
for y in (181,205,229,253):
    block(27,y,19,21,11,['#6ca9ff','#4382dc','#357bd5']);block(25,y,4,21,17,blue,11)
plant(34,284)
# low front walls, exit gap
block(0,294,141,6,18,wall);block(0,294,141,6,2,blue,18)
block(226,294,74,6,18,wall);block(226,294,74,6,2,blue,18)
block(294,12,6,77,22,wall);block(294,12,6,77,2,blue,22)
plant(287,51)
block(294,204,6,96,12,wall);block(294,204,6,96,2,blue,12)
move(182,303,-8,.38)
add('<path d="M-24 -3H18V-10L31 0L18 10V3H-24Z" fill="#049d88" transform="matrix(0 1 -1 0 0 0) scale(.64)"/>')
end()
end()
add('<g id="extra-desk">');counter(154);end()
add('<g id="extra-room">')
block(57,145,75,4,54,wall);block(57,145,75,4,3,blue,54)
sign(92,151,39,'진료실','#1e63ca')
person(90,183,'white',2)
block(58,207,6,25,24,white);block(114,207,6,25,24,white)
block(56,205,66,29,4,white,24);pc(100,215,28)
block(78,240,21,15,13,blue);block(78,253,21,3,14,blue,13)
end()

spots = {
    'wait': ('#ec9721', [(191,197),(160,215)]),
    'exam': ('#ec9721', [(304,161)]),
    'pay': ('#1974f1', [(415,211),(450,224),(485,237),(385,221),(417,247),(453,260)]),
    'out': ('#009b84', [(252,247),(288,260),(324,273),(360,286),(270,209),(306,222),(342,235),(378,248)])
}
for station,(color,coords) in spots.items():
    for i,(x,y) in enumerate(coords):
        add(f'<g id="{station}-{i}">')
        person(*floor_pos(x,y), color, i + (station=='wait'))
        end()
add('</svg>')
Path('site/media/clinic.svg').write_text('\n'.join(drawing)+'\n')
